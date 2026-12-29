import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {tmpdir} from 'node:os';
import {execute,runChecks} from '../src/process.mjs';
import {create,checked} from '../src/workflow.mjs';

function fresh(t) {
  const root=fs.mkdtempSync(path.join(tmpdir(),'loopsail platform Gr\u00fc\u00dfe-'));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  return root;
}

const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));

test('process execution preserves argv and cwd for Unicode paths with spaces',async t=>{
  const root=fresh(t);
  const expected=['two words','Gr\u00fc\u00dfe \u{1F9ED}','one&two','%PATH%'];
  const code='process.stdout.write(JSON.stringify({args:process.argv.slice(1),cwd:process.cwd()}))';
  const result=await execute(root,[process.execPath,'-e',code,...expected],'',5);
  assert.equal(result.passed,true,result.stderr);
  assert.deepEqual(JSON.parse(result.stdout),{args:expected,cwd:fs.realpathSync(root)});
});

test('timeouts terminate the process tree instead of leaving child work running',async t=>{
  const root=fresh(t);
  const marker=path.join(root,'child-finished-after-timeout.txt');
  const childCode=`process.stdout.write('ready'); setTimeout(()=>require('node:fs').writeFileSync(${JSON.stringify(marker)},'late'),5000); setInterval(()=>{},1000);`;
  const parentCode=`const {spawn}=require('node:child_process'); const child=spawn(process.execPath,['-e',${JSON.stringify(childCode)}],{stdio:['ignore','pipe','ignore']}); child.stdout.once('data',()=>process.stdout.write('descendant-ready')); setInterval(()=>{},1000);`;
  const result=await execute(root,[process.execPath,'-e',parentCode],'',3);
  assert.equal(result.passed,false);
  assert.match(result.reason,/timeout/);
  assert.match(result.stdout,/descendant-ready/);
  await wait(2700);
  assert.equal(fs.existsSync(marker),false,'a child process survived the timeout');
});

test('unsupported launcher results pause workflow instead of consuming repairs',async()=>{
  const runs=await runChecks([['sample.cmd','test']],async()=>({passed:false,unsupportedLauncher:true,
    reason:'Windows .cmd/.bat launchers are not run directly because LoopSail keeps shell=false.',stdout:'',stderr:'',durationMs:0}),()=>{});
  assert.equal(runs[0].unsupportedLauncher,true);
  const state=create('Run the project checks','Node.js',[['sample.cmd','test']]);
  state.stage='check';
  state.tasks=[{id:'T1',fixes:0}];
  checked(state,runs,'revision');
  assert.equal(state.stage,'check');
  assert.equal(state.tasks[0].fixes,0);
  assert.match(state.policy.issue.reason,/sample\.cmd/);
  assert.match(state.policy.issue.action,/native executable or interpreter/);
});

test('Windows batch shims fail closed without running through a shell',{skip:process.platform!=='win32'},async t=>{
  const root=fresh(t);
  const marker=path.join(root,'batch-ran.txt');
  const script=path.join(root,'fake runner.cmd');
  fs.writeFileSync(script,`@echo off\r\necho ran>"${marker}"\r\n`);
  const result=await execute(root,[script],'',3);
  assert.equal(result.passed,false);
  assert.equal(result.unsupportedLauncher,true);
  assert.match(result.reason,/shell=false/);
  assert.equal(fs.existsSync(marker),false);
  const runs=await runChecks([[script]],command=>execute(root,command,'',3),()=>{});
  assert.equal(runs[0].unsupportedLauncher,true);
  const state=create('Run the project checks','Node.js',[[script]]);
  state.stage='check';
  state.tasks=[{id:'T1',fixes:0}];
  checked(state,runs,'revision');
  assert.equal(state.stage,'check');
  assert.equal(state.tasks[0].fixes,0);
  assert.match(state.policy.issue.action,/native executable or interpreter/);
});
