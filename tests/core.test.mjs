import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';
import { tmpdir } from 'node:os';
import { argv, fingerprint } from '../src/util.mjs';
import { create, result, fail, answer, checked, confirmation, newCycle, guard, reopen } from '../src/workflow.mjs';
import { Store } from '../src/store.mjs';
import { detect } from '../src/stack.mjs';
import { packet, prompt, connect } from '../src/context.mjs';
import { driver, parseResponse, execute, runChecks } from '../src/process.mjs';

function fresh(t) {
  const root = fs.mkdtempSync(path.join(tmpdir(), 'loopsail core '));
  t.after(() => fs.rmSync(root, { force: true, recursive: true }));
  return root;
}
const plan = { design: 'Simple', tasks: [{ title: 'Deliver', acceptance: 'A visible outcome' }] };
const goal = () => create('Ship a feature', 'any', [['node', '--version']]);
function atBuild(confirm = false) {
  const s = goal();
  s.confirm = confirm;
  result(s, { summary: 'A small change', criteria: ['Works'] });
  result(s, plan);
  return s;
}
function atReview() {
  const s = atBuild();
  result(s, { summary: 'Implemented' });
  checked(s, [{ passed: true }], 'snapshot');
  return s;
}

test('A stack can be entirely new', () => {
  const s = create('Create a system', 'My private language', []);
  assert.equal(s.stack, 'My private language');
  assert.equal(s.stage, 'brief');
});
test('Malformed agent brief never advances', () => {
  const s = goal();
  assert.throws(() => result(s, { criteria: [] }));
  assert.equal(s.stage, 'brief');
});
test('An empty plan is refused', () => {
  const s = goal();
  result(s, { summary: 'Feature', criteria: ['Must work'] });
  assert.throws(() => result(s, { design: 'Plan', tasks: [] }));
  assert.equal(s.stage, 'plan');
});
test('Approval pause supports feedback and replanning', () => {
  const s = atBuild(true);
  assert.equal(s.stage, 'confirm');
  assert.throws(() => result(s, { summary: 'Skip' }));
  confirmation(s, 'Add a test');
  assert.equal(s.stage, 'plan');
  assert.match(prompt(packet(s)), /Add a test/);
  result(s, plan);
  confirmation(s);
  assert.equal(s.stage, 'build');
});
test('Questions survive until answered', () => {
  const s = goal();
  result(s, { blocked: 'Which browser?' });
  assert.throws(() => result(s, {}));
  answer(s, 'Support Firefox.');
  assert.equal(s.blocker, null);
  assert.match(prompt(packet(s)), /Firefox/);
});
test('A check failure feeds the actual failure into the next work packet', () => {
  const s = atBuild();
  result(s, { summary: 'Changed files' });
  checked(s, [{ passed: false, command: 'mycompiler', reason: 'exit 1', output: 'Type mismatch' }], 'snapshot');
  assert.equal(s.stage, 'fix');
  assert.match(prompt(packet(s)), /Type mismatch/);
  result(s, { summary: 'Fixed the type' });
  assert.equal(s.tasks[0].fixes, 1);
  assert.equal(s.stage, 'check');
});
test('Reviewer cannot bypass required checks', () => {
  const s = atBuild();
  result(s, { summary: 'Change' });
  assert.throws(() => result(s, { verdict: 'pass', summary: 'Fine' }));
  assert.throws(() => checked(s, [], 'x'));
  assert.equal(s.stage, 'check');
});
test('Invalid verdict does not count as a pass', () => {
  const s = atReview();
  assert.throws(() => result(s, { verdict: 'okay', summary: 'Maybe' }));
  assert.equal(s.stage, 'review');
});
test('Review changes reopen the current task', () => {
  const s = atReview();
  result(s, { verdict: 'changes', summary: 'Cover empty input' });
  assert.equal(s.stage, 'fix');
  assert.equal(s.feedback.kind, 'review');
  assert.equal(s.tasks[0].done, false);
});
test('Final failure requires another repair and review', () => {
  const s = atReview();
  result(s, { verdict: 'pass', summary: 'Reviewed' });
  assert.equal(s.stage, 'final');
  fail(s, 'check', 'Regression in previous task');
  assert.equal(s.stage, 'fix');
  assert.equal(s.tasks[0].done, false);
});
test('A new feature retains the previous decision history', () => {
  const s = atReview();
  result(s, { verdict: 'pass', summary: 'Reviewed' });
  checked(s, [{ passed: true }], 'snapshot');
  assert.equal(s.stage, 'ready');
  newCycle(s, 'Next change');
  assert.equal(s.cycle, 2);
  assert.equal(s.archives[0].tasks[0].review, 'Reviewed');
  assert.equal(s.stage, 'brief');
  assert.equal(s.tasks.length, 0);
});
test('Changed files block acceptance until a recheck', () => {
  const s = atReview();
  assert.throws(() => guard(s, 'different'));
  reopen(s, 'Retest');
  assert.equal(s.stage, 'check');
  assert.equal(s.verification, null);
});
test('Command parser keeps spaces and does not expand environment variables', () => {
  assert.deepEqual(argv('python "two words.py" $HOME'), ['python','two words.py','$HOME']);
  assert.deepEqual(argv('["some program","--file","path with spaces"]'), ['some program','--file','path with spaces']);
  assert.throws(() => argv('run a && other'));
  assert.throws(() => argv("bad 'quote"));
});
test('One JSON response with optional Markdown fencing', () => {
  assert.deepEqual(parseResponse('```json\n{"ok":true}\n```'), { ok: true });
  assert.throws(() => parseResponse('unstructured output'));
  assert.throws(() => parseResponse('[]'));
});
test('Automation requires an explicit command and keeps arguments separate', () => {
  assert.throws(() => driver(), /--driver/);
  assert.throws(() => driver('node task.mjs && other'));
  assert.deepEqual(driver('node "my task.mjs"').command, ['node','my task.mjs']);
  assert.deepEqual(driver(['node','task.mjs']).command, ['node','task.mjs']);
});
test('The project can be copied without the old session', t => {
  const dir = fresh(t);
  const a = new Store(dir);
  a.init(atReview());
  const copy = path.join(dir,'second');
  fs.cpSync(a.dir, path.join(copy, '.loopsail'), { recursive: true });
  assert.deepEqual(packet(new Store(copy).load()), packet(a.load()));
});
test('Store respects incompatible existing projects', t => {
  const s = new Store(fresh(t));
  fs.mkdirSync(s.dir);
  fs.writeFileSync(path.join(s.dir,'history.json'), '[]');
  assert.throws(() => s.init(goal()), /already/);
  assert.throws(() => s.load(), /untouched/);
});
test('Only one writer can work in a project', async t => {
  const s = new Store(fresh(t));
  s.init(goal());
  await s.write(async () => assert.rejects(() => s.write(() => {}), /writer/));
  assert.equal(fs.existsSync(s.lock), false);
});
test('Stack detection offers suggestions without running them', t => {
  const root = fresh(t);
  for (const f of ['go.mod','Makefile','Cargo.toml','frontend.csproj','pom.xml','package.json']) {
    fs.writeFileSync(path.join(root,f), f === 'package.json' ? '{"scripts":{"test":"test"}}' : 'test:\n');
  }
  const detected = detect(root);
  assert.equal(detected.suggestions.length, 6);
  assert.ok(detected.stack.includes('.NET'));
  assert.ok(detected.stack.includes('Rust'));
});
test('Stack detection finds project manifests below the root without following ignored trees', t => {
  const root=fresh(t);
  fs.mkdirSync(path.join(root,'backend'),{recursive:true});
  fs.writeFileSync(path.join(root,'backend','package.json'),'{}');
  fs.writeFileSync(path.join(root,'backend','api.mjs'),'');
  fs.writeFileSync(path.join(root,'hours.py'),'');
  fs.mkdirSync(path.join(root,'node_modules','python-app'),{recursive:true});
  fs.writeFileSync(path.join(root,'node_modules','python-app','requirements.txt'),'pytest');
  const detected=detect(root);
  assert.deepEqual(detected.stack,['Node.js','Python']);
  assert.deepEqual(detected.markers,['backend/api.mjs','backend/package.json','hours.py']);
});
test('Connect all checks for collisions before writing anything', t => {
  const root = fresh(t);
  fs.writeFileSync(path.join(root, 'CLAUDE.md'), 'mine');
  assert.throws(() => connect(root, 'all'), /already exists/);
  assert.equal(fs.readFileSync(path.join(root, 'CLAUDE.md'), 'utf8'), 'mine');
  assert.equal(fs.existsSync(path.join(root, 'LoopSail.md')), false);
});
test('Connect generates portable instructions', t => {
  const root = fresh(t);
  assert.equal(connect(root,'all').length, 6);
  assert.match(fs.readFileSync(path.join(root, 'LoopSail.md'),'utf8'), /loopsail next/);
});
test('State and common build caches do not affect the source fingerprint', t => {
  const dir = fresh(t);
  const before = fingerprint(dir);
  new Store(dir).init(goal());
  fs.mkdirSync(path.join(dir, 'node_modules'));
  fs.writeFileSync(path.join(dir,'node_modules','cache'), 'ignored');
  assert.equal(fingerprint(dir), before);
  fs.writeFileSync(path.join(dir,'main.c'), 'int main(){}');
  assert.notEqual(fingerprint(dir), before);
});
test('Missing executable returns a clear check failure', async t => {
  const r = await execute(fresh(t), ['loopsail-no-such-program-3f18'], '', 3);
  assert.equal(r.passed, false);
  assert.equal(r.reason, 'ENOENT');
  assert.equal(r.missingExecutable, true);
});
test('Process timeouts stop the runner', async t => {
  const r = await execute(fresh(t), [process.execPath, '-e', 'setTimeout(()=>{},5000)'], '', 0.15);
  assert.equal(r.passed, false);
  assert.match(r.reason, /timeout/);
});

test('Managed checks preserve the zero-test guard and stop at the first failure', async () => {
  const run = async () => ({passed:true, stdout:'Ran 0 tests', stderr:'', reason:'exit 0'});
  const results = await runChecks([['first'],['second']], run, () => {}, {rejectEmpty:true});
  assert.equal(results.length, 1);
  assert.equal(results[0].reason, 'zero tests');
  assert.equal(results[0].passed, false);
});
