import test from 'node:test';
import assert from 'node:assert/strict';
import {runChecks} from '../src/process.mjs';

test('ordinary checks reject empty or entirely skipped suites', async () => {
  for (const [stdout, expected] of [['tests 0',false],['# tests 3\n# skipped 3',false],
    ['Ran 0 tests',false],['tests 3\nskipped 1',true],['compiled',true]]) {
    const [result] = await runChecks([['tool']], async () => ({passed:true, stdout, stderr:''}), () => {});
    assert.equal(result.passed,expected);
  }
});

import {assessment} from '../src/evidence.mjs';
import {create,result,checked} from '../src/workflow.mjs';

test('review observations are linked to brief criteria, separate from test outcomes', () => {
  const s=create('goal','any',[]);
  result(s,{summary:'brief',criteria:['save','load']});
  result(s,{design:'design',tasks:[{title:'storage', acceptance:'works'}]});
  result(s,{summary:'built'});
  const runs=[{command:'test',passed:true}];
  checked(s,runs,'hash');
  const review={summary:'checked',verdict:'pass'};
  assert.throws(()=>result(s,{...review,evidence:[{criterion:3,detail:'bad'}]}));
  result(s,{...review,evidence:[{criterion:1,detail:'save test'}]});
  checked(s,runs,'hash');
  assert.deepEqual(assessment(s).missing,[2]);
  assert.equal(assessment(s).readiness,'checks-only');
  assert.equal(assessment(s,true).readiness,'stale');
});

import {preserveRegressionChecks} from '../src/workflow.mjs';
import {testStage} from '../src/runner.mjs';
import {applyFiles} from '../src/guard.mjs';
import {fingerprint} from '../src/util.mjs';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

function folder(t) {
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'loopsail-tests-'));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  return root;
}

test('protect independent files and keep previous check commands',t=>{
  const root=folder(t);
  const files=[{path:'independent-tests/a',base:null,content:'test'}];
  assert.throws(()=>applyFiles(root,{files},['independent-tests'],fingerprint(root)),/owner control/);
  const s={tasks:[{done:true}],checks:[['test']]};
  assert.throws(()=>preserveRegressionChecks(s,[['lint']]),/regression/);
  preserveRegressionChecks(s,[['lint'],['test']]);
});

test('edits during a passing check require another run',async t=>{
  const root=folder(t);
  const s=create('goal','any',[[process.execPath,'-e',"require('fs').writeFileSync('file','x')"]]);
  s.stage='check';
  await assert.rejects(testStage(root,s,10,()=>{}),/changed during checks/);
  assert.equal(s.stage,'check');
  await testStage(root,s,10,()=>{});
  assert.equal(s.stage,'review');
});

import {changes} from '../src/changes.mjs';

test('saved context compares files by hash and supports scoped handoffs',t=>{
  const root=folder(t);
  fs.writeFileSync(path.join(root,'first'),'a');
  changes(root,[],true);
  assert.deepEqual(changes(root).files,[]);
  fs.writeFileSync(path.join(root,'first'),'b');
  fs.writeFileSync(path.join(root,'second'),'c');
  assert.deepEqual(changes(root,['first']).files.map(f=>f.change),['modified']);
  fs.unlinkSync(path.join(root,'first'));
  assert.equal(changes(root).files.at(-1).change,'removed-or-excluded');
});

import {adapter,managedLocation} from '../src/adapters.mjs';
test('native managed adapters isolate authentication lists and reject unknown providers',()=>{
  assert.equal(adapter('generic'),undefined);
  assert.equal(adapter('constructor'),undefined);
  assert.equal(managedLocation('/home/user/cli'),false);
  assert.equal(managedLocation('/usr/bin/cli'),true);
  const a=adapter('claude');
  assert.ok(a.variables.every(k=>!adapter('codex').variables.includes(k)));
  a.args.push('new');
  assert.ok(!adapter('claude').args.includes('new'));
});

import {gate,checkId} from '../src/evidence.mjs';

test('gate requires current automated results, linked reviews and no blocking findings',()=>{
  const s={stage:'ready',brief:{criteria:['save']},checks:[['test']],
    tasks:[{done:true,reviewChecks:['test'],evidence:[{criterion:1,detail:'saved',revision:'hash',checkId:checkId(['test'])}]}],
    verification:{fingerprint:'hash',results:[{passed:true,argv:['test'],tests:[{passed:1,failed:0,criteria:[]}]}]}};
  const scan={revision:'hash',issues:[],implementationFiles:1};
  assert.ok(gate(s,scan).passed);
  assert.ok(!gate(s,{...scan,revision:'changed'}).passed);
  assert.ok(!gate(s,{...scan,issues:[{severity:'block'}]}).passed);
  s.tasks[0].evidence=[];
  assert.deepEqual(gate(s,scan).missing,[1]);
  assert.ok(!gate(s,scan).passed);
});

import {stage,restoreStage} from '../src/team.mjs';
import {read} from '../src/project.mjs';
test('stage rollback only repoints local metadata to a matching snapshot',t=>{
  const root=folder(t);
  fs.mkdirSync(path.join(root,'api'));
  const deploy=text=>{
    fs.writeFileSync(path.join(root,'api','file'),text);
    return stage({root},{stage:'ready',verification:{results:[{}],fingerprint:fingerprint(root)}},'api',{yes:true});
  };
  const a=deploy('one'),b=deploy('two');
  assert.equal(restoreStage(root,'api',false).revision,a.revision);
  assert.equal(read(root,'stage-api.json').revision,b.revision);
  restoreStage(root,'api',true);
  assert.equal(read(root,'stage-api.json').revision,a.revision);
  fs.writeFileSync(path.join(b.localSnapshot,'file'),'changed');
  assert.throws(()=>restoreStage(root,'api',true),/changed/);
});

import {extendGate} from '../src/findings.mjs';
test('external findings can only tighten the local gate',()=>{
  const base={revision:'hash',passed:true,blockers:[]};
  const report={version:1,revision:'hash',findings:[{severity:'block',message:'failed'}]};
  assert.equal(extendGate(base,report).passed,false);
  assert.throws(()=>extendGate(base,{...report,revision:'old'}));
  assert.equal(extendGate({...base,passed:false},{...report,findings:[]}).passed,false);
  assert.throws(()=>extendGate(base,{...report,findings:[{command:'run'}]}));
});

import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

test('CLI rejects a real empty suite, resumes and applies external reports',t=>{
  const root=folder(t);
  const cli=fileURLToPath(new URL('../bin/loopsail.mjs',import.meta.url));
  const env={...process.env};
  delete env.NODE_TEST_CONTEXT;
  function run(args,status=0,input='') {
    const proc=spawnSync(process.execPath,[cli,...args],{cwd:root,encoding:'utf8',input,env});
    assert.equal(proc.status,status,proc.stderr+proc.stdout);
    return proc.stdout;
  }
  run(['init','project','--check','node --test']);
  run(['done','brief','--criterion','adds values']);
  run(['done','design']);
  run(['done','built']);
  assert.match(run(['check'],1),/zero tests/);
  fs.writeFileSync(path.join(root,'sum.mjs'),'export const sum=(a,b)=>a+b;');
  fs.writeFileSync(path.join(root,'sum.test.mjs'),"import {sum} from './sum.mjs'; import test from 'node:test'; import assert from 'node:assert/strict'; test('sum',()=>assert.equal(sum(1,1),2));");
  run(['done','added test']);
  run(['check']);
  run(['done','reviewed','--criterion','1 sum test']);
  run(['check']);
  run(['verify']);
  const gate=JSON.parse(run(['gate']));
  assert.ok(gate.passed);
  run(['gate','-'],1,JSON.stringify({version:1,revision:gate.revision,findings:[{severity:'block',message:'failed'}]}));
  run(['gate','-'],2,'{}');
  assert.equal(JSON.parse(run(['report','--json'])).evidence.readiness,'reviewed-with-evidence');
});
