import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const cli = fileURLToPath(new URL('../bin/loopsail.mjs', import.meta.url));
const script = fileURLToPath(new URL('../examples/offline-driver.mjs', import.meta.url));
const demo = JSON.stringify([process.execPath, script, 'js']);

function box(t) {
  const cwd = fs.mkdtempSync(path.join(tmpdir(), 'loopsail cli '));
  t.after(() => fs.rmSync(cwd, { force: true, recursive: true }));
  function run(args, code = 0, input = '') {
    const r = spawnSync(process.execPath, [cli, ...args], { cwd, encoding: 'utf8', input, timeout: 30000 });
    assert.equal(r.status, code, args.join(' ') + '\n' + r.stdout + '\n' + r.stderr);
    return r.stdout + r.stderr;
  }
  return { cwd, run, info: () => JSON.parse(run(['status','--json'])),
    write: (file, value) => fs.writeFileSync(path.join(cwd,file),value) };
}

test('Full offline loop repairs a real failed test and review request', t => {
  const {run} = box(t);
  run(['demo','js-demo']);
  run(['-C','js-demo','verify']);
  const report = JSON.parse(run(['-C','js-demo','report','--json']));
  assert.equal(report.stage,'ready');
  assert.equal(report.tasks.length, 2);
  assert.equal(report.tasks[0].fixes, 2);
  assert.equal(report.history.filter(e => e.type === 'check-failed').length,1);
  assert.equal(report.history.filter(e => e.type === 'review-failed').length,1);
});

test('Plain guided mode works with no compiler or agent', t => {
  const {run,info} = box(t);
  run(['init','Design an accessible portfolio','--stack','Plain HTML and CSS']);
  run(['done','Accessible navigation','--criterion','Works with keyboard only']);
  run(['done','Use semantic HTML','--task','Build one page']);
  run(['done','Created page']);
  run(['check','--manual','Tabbed through every link']);
  run(['fix','Add visible focus style']);
  run(['done','Added focus outline']);
  run(['check','--manual','Verified focus']);
  run(['done','Keyboard check passed']);
  run(['check','--manual','Final browser check']);
  assert.equal(info().stage,'ready');
  assert.match(run(['verify'],1), /verification command/);
  run(['new','Add dark mode']);
  assert.equal(info().cycle,2);
  assert.equal(info().stage,'brief');
});

test('Automation pauses for plan approval and can resume in a different process', t => {
  const {run,info} = box(t);
  run(['init','Make slugs','--pause-plan','--check','node test.mjs','--driver',demo,'--auto'],1);
  assert.equal(info().stage, 'confirm');
  run(['revise','Keep it small']);
  run(['auto','--driver',demo],1);
  run(['approve']);
  run(['auto','--driver',demo,'--max-steps','1'],1);
  assert.equal(info().stage, 'check');
  run(['auto','--driver',demo]);
  assert.equal(info().stage,'ready');
});

test('Repair budget persists until explicitly raised or work is done manually', t => {
  const {run,info} = box(t);
  run(['init','Test retry budget','--check','node test.mjs']);
  assert.match(run(['auto','--driver',demo,'--max-fixes','1'],1), /Repair limit/);
  assert.equal(info().stage, 'fix');
  assert.equal(info().current.fixes, 1);
  run(['auto','--driver',demo,'--max-fixes','1'],1);
  assert.equal(info().current.fixes, 1);
  run(['auto','--driver',demo,'--max-fixes','2']);
  assert.equal(info().stage, 'ready');
});

test('Multiple checks run and a local manual waiver is rejected', t => {
  const {run,info} = box(t);
  run(['init','Hello','--check','node --version','--check','node --help']);
  run(['done','output']);
  run(['done','design']);
  run(['done','created files']);
  run(['check','--manual','skip'],2);
  run(['check']);
  assert.equal(info().verification.results.length,2);
});

test('External JSON responses can ask for clarification', t => {
  const {run,info} = box(t);
  run(['init','Build a UI']);
  run(['submit'],0,'{"blocked":"Which screen size?"}');
  assert.match(run(['next']), /Which screen size/);
  run(['answer','Mobile first']);
  run(['submit'],0,'{"summary":"Phone layout","criteria":["Fit 360 px"]}');
  assert.equal(info().stage,'plan');
  assert.match(run(['prompt']), /Mobile first/);
});

test('Auto refuses to run when no checks have been configured', t => {
  const {run,info} = box(t);
  run(['init','A task']);
  assert.match(run(['auto','--driver',demo],1), /No agent was started/);
  assert.equal(info().stage,'brief');
});

test('An unavailable driver stops without skipping a stage', t => {
  const {run,info} = box(t);
  run(['init','A task','--check','node --version']);
  assert.match(run(['auto','--driver','no-such-loopsail-exe-42'],1), /ENOENT/);
  assert.equal(info().stage,'brief');
});

test('Non-JSON driver output fails closed and never executes as a command', t => {
  const {run,info,write,cwd} = box(t);
  write('bad.mjs', "console.log('touch unexpected')");
  run(['init','A task','--check','node --version']);
  run(['auto','--driver','node bad.mjs'],1);
  assert.equal(info().stage,'brief');
  assert.equal(fs.existsSync(path.join(cwd,'unexpected')),false);
});

test('A planning driver that writes files cannot silently advance', t => {
  const {run,info,write} = box(t);
  write('bad.mjs', "import fs from 'node:fs'; fs.writeFileSync('side-effect','x'); console.log(JSON.stringify({summary:'OK',criteria:['test']}))");
  run(['init','A task','--check','node --version']);
  assert.match(run(['auto','--driver','node bad.mjs'],1), /Files changed/);
  assert.equal(info().stage,'brief');
});

test('Stale acceptance blocks verify and requires a fresh review', t => {
  const {run,info,write} = box(t);
  run(['init','A task','--check','node --version']);
  for (const step of ['describe','plan','build']) run(['done',step]);
  run(['check']);
  run(['done','reviewed']);
  run(['check']);
  write('other.txt','changed');
  assert.equal(info().stale, true);
  run(['verify'],1);
  run(['reopen']);
  run(['check']);
  assert.equal(info().stage, 'review');
});

test('Dedicated reviewer receives the actual task and can request input', t => {
  const {run,info,write} = box(t);
  write('review.mjs', "import fs from 'node:fs'; const p=JSON.parse(fs.readFileSync(0,'utf8')); console.log(JSON.stringify({blocked:'Review ' + p.current.title}))");
  run(['init','A task','--check','node test.mjs']);
  run(['auto','--driver',demo,'--review-driver','node review.mjs'],1);
  assert.match(info().blocker, /Review Build slug/);
  run(['answer','Continue']);
  run(['auto','--driver',demo]);
  assert.equal(info().stage, 'ready');
});

test('New project setup preserves prior work and existing instructions', t => {
  const {run,write,info} = box(t);
  write('CLAUDE.md', 'original instructions');
  run(['init','A task']);
  run(['init','Another task'],2);
  run(['connect','claude'],2);
  assert.equal(info().goal, 'A task');
  assert.match(run(['instructions']),/loopsail next/);
});

test('LoopSail has a stable name and shows its release only on request', t => {
  const {run, cwd} = box(t);
  const pkg = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url)));
  const readme = fs.readFileSync(new URL('../README.md', import.meta.url), 'utf8');
  assert.equal(pkg.name, 'loopsail');
  assert.equal(pkg.bin.loopsail, 'bin/loopsail.mjs');
  assert.match(readme, /^# LoopSail\n/);
  assert.match(readme, /npm install -g \.\/loopsail\.tgz/);
  assert.equal(run(['--version']).trim(), pkg.version);
  for (const text of [readme, run([]), run(['--help']), run(['instructions'])]) {
    assert.ok(text.includes('LoopSail'));
    assert.equal(text.includes(pkg.version), false);
  }
  run(['init', 'Create an online menu']);
  assert.ok(fs.existsSync(path.join(cwd,'.loopsail','workflow.json')));
  assert.match(run([]), /Next: loopsail done/);
});

test('Compatible earlier projects resume in place with their task history', t => {
  const {run, cwd, info} = box(t);
  const current = path.join(cwd, '.loopsail');
  const previous = path.join(cwd, '.edai');
  run(['init', 'Ship the docs']);
  run(['done', 'Document setup']);
  fs.renameSync(current, previous);
  assert.match(run([]), /Ship the docs/);
  assert.equal(info().stage, 'plan');
  run(['done', 'Use Markdown', '--task', 'Add a quick start']);
  assert.equal(info().stage, 'build');
  assert.equal(info().current.title, 'Add a quick start');
  assert.equal(fs.existsSync(current), false);
  run(['init', 'Replace existing work'], 2);
  assert.equal(info().goal, 'Ship the docs');
});

test('A new project takes priority when an older state folder also exists', t => {
  const {run, cwd, info} = box(t);
  run(['init', 'My current project']);
  const old = path.join(cwd, '.edai');
  fs.mkdirSync(old);
  fs.writeFileSync(path.join(old, 'workflow.json'), 'preserve this');
  assert.equal(info().goal, 'My current project');
  run(['done', 'An accessible page']);
  assert.equal(fs.readFileSync(path.join(old, 'workflow.json'), 'utf8'), 'preserve this');
});
