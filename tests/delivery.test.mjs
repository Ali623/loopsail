import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {collectResults,readResults} from '../src/test-results.mjs';
import {runChecks} from '../src/process.mjs';
import {gate,observation} from '../src/evidence.mjs';
import {checkBaseline,protect} from '../src/protection.mjs';
import {Store} from '../src/store.mjs';
import {create,dependencies,parseBrief} from '../src/workflow.mjs';
import {applyFiles,recover} from '../src/guard.mjs';
import {read,save} from '../src/project.mjs';
import {fingerprint} from '../src/util.mjs';
import {changes} from '../src/changes.mjs';
import {managed,stageRole} from '../src/managed.mjs';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

function project(t) {
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'loopsail-delivery-'));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  const store=new Store(root);
  store.init(create('store values','any',[['node','--test']]));
  return store;
}

test('streamed test results survive chunk boundaries, large logs and mixed skips',()=>{
  const stream=collectResults();
  for(const part of ['# tes','ts 0\r','\n','x'.repeat(2200000),'\n'])stream.write(part);
  assert.equal(stream.finish().failure,'zero tests');
  assert.equal(readResults('tests 3\npass 0\nskipped 2\ntodo 1').failure,'zero tests');
  assert.equal(readResults('tests 3\npass 2\nfail 0\nskipped 1').summaries[0].passed,2);
  assert.equal(readResults('tests 3\npass 2\nfail 0').failure,'invalid test summary');
});

test('portable results are validated and bound to the selected command and criteria',async()=>{
  const text='LOOPSAIL_TESTS '+JSON.stringify({total:2,passed:1,failed:0,skipped:1,criteria:[1]});
  assert.equal(readResults(text+'\n'+text).summaries.length,2);
  const run = async ([cmd])=>({passed:true,stdout:cmd==='test'?text:'compiled',stderr:''});
  const results=await runChecks([['build'],['test']],run,()=>{});
  const verification={results,fingerprint:'current'};
  assert.throws(()=>observation(verification,1,1));
  assert.throws(()=>observation(verification,2,2));
  assert.equal(observation(verification,1,2).command,'test');
  assert.equal(readResults('LOOPSAIL_TESTS {}').failure,'invalid test summary');
  assert.equal(readResults('LOOPSAIL_TESTS {"total":2,"passed":1,"failed":1,"skipped":0}').failure,'reported test failures');
});

test('a successful environment command and a review claim cannot pass the gate',async()=>{
  const checks=[['node','--version']];
  const results=await runChecks(checks,async()=>({stdout:'v22',stderr:'',passed:true}),()=>{});
  const state={checks,stage:'ready',brief:{criteria:['stores data']},
    tasks:[{done:true,reviewChecks:['node --version'],evidence:[{criterion:1,detail:'reviewed'}]}],
    verification:{results,fingerprint:'rev'}};
  const report=gate(state,{revision:'rev',issues:[],implementationFiles:0});
  assert.equal(report.passed,false);
  assert.deepEqual(report.uncovered,[1]);
  assert.ok(report.blockers.includes('No implementation file detected'));
});

test('approval is pinned to the inspected independent test contents',t=>{
  const store=project(t), s=store.load();
  const dir=path.join(store.root,'independent-tests','build');
  fs.mkdirSync(dir,{recursive:true});
  const file=path.join(dir,'check');
  fs.writeFileSync(file,'original');
  assert.throws(()=>checkBaseline(store.root,s),/Independent tests/);
  const old=protect(store,s,{}).current;
  fs.writeFileSync(file,'new');
  assert.throws(()=>protect(store,s,{yes:true,revision:old}),/Baseline changed/);
  protect(store,s,{yes:true,revision:protect(store,s,{}).current});
  checkBaseline(store.root,store.load());
  fs.unlinkSync(file);
  assert.throws(()=>checkBaseline(store.root,store.load()),/Independent tests/);
});

test('recovery distinguishes failed workflow saves from committed state',t=>{
  const store=project(t), root=store.root;
  const file=path.join(root,'example');
  const apply=commit=>applyFiles(root,{files:[{path:'example',content:'value',base:null}]},
    ['example'],fingerprint(root),false,commit);
  assert.throws(()=>apply(()=>{throw new Error('disk full');}),/disk full/);
  assert.equal(fs.existsSync(file),false);
  apply((paths,id)=>store.save({...store.load(),appliedTransaction:id}));
  save(root,'transaction.json',read(root,'checkpoint.json'));
  assert.deepEqual(recover(root),[]);
  assert.equal(fs.readFileSync(file,'utf8'),'value');
  recover(root,true);
  assert.equal(fs.existsSync(file),false);
});

test('dependency lists allow independent tasks and prevent cycles and duplicate edges',()=>{
  assert.deepEqual(dependencies([],1),[]);
  assert.deepEqual(dependencies(['T1','T3'],3),['T1','T3']);
  assert.throws(()=>dependencies(['T2'],1));
  assert.throws(()=>dependencies(['T1','T1'],2));
  assert.throws(()=>parseBrief({summary:'brief',criteria:['Store data',' store  DATA ']}));
});

test('scoped comparison stays local to the selected subtree',t=>{
  const {root}=project(t);
  fs.mkdirSync(path.join(root,'src'));
  fs.writeFileSync(path.join(root,'src','file'),'content');
  fs.writeFileSync(path.join(root,'outside'),Buffer.alloc(600000));
  const result=changes(root,['src']);
  assert.equal(result.omitted,0);
  assert.equal(result.revision,null);
  assert.equal(result.files.length,1);
  assert.throws(()=>changes(root,['../outside']));
});

test('a separate reviewer handles final review and remains required on resume',async t=>{
  const store=project(t), s=store.load();
  s.stage='review';
  s.brief={criteria:['show value']};
  s.tasks=[{id:'T1',title:'show',acceptance:'visible'}];
  s.verification={results:[],fingerprint:fingerprint(store.root)};
  s.reviewProvider='codex';
  await assert.rejects(managed(store,s,{provider:'local'}),/--reviewer/);
  const reviewer={args:[process.execPath,'-e','console.log(JSON.stringify({verdict:"pass",summary:"reviewed"}))'],env:process.env};
  await stageRole(store,s,'reviewer',{reviewer,reviewProvider:'codex',timeout:10,scope:[]});
  assert.equal(s.history.at(-1).actor,'reviewer/codex');
  assert.equal(s.stage,'final');
});

function cli(t) {
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'loopsail-integration-'));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  const bin=fileURLToPath(new URL('../bin/loopsail.mjs',import.meta.url));
  return {root,run(args,status=0,extra={}) {
    const result=spawnSync(process.execPath,[bin,...args],{cwd:root,encoding:'utf8',env:{...process.env,...extra}});
    assert.equal(result.status,status,result.stdout+result.stderr);
    return result.stdout;
  }};
}

test('empty project with successful environment command stays checks-only',t=>{
  const {run}=cli(t);
  run(['init','project','--check','node --version']);
  run(['decision','Keep the data local']);
  run(['done','brief','--criterion','save data']);
  run(['done','design']);
  run(['done','built']);
  run(['check']);
  run(['done','reviewed','--criterion','1 reviewed']);
  run(['check']);
  assert.match(run(['verify']),/checks-only/);
  const gate=JSON.parse(run(['gate'],1));
  assert.deepEqual(gate.uncovered,[1]);
  assert.ok(gate.blockers.includes('No implementation file detected'));
  run(['new','next feature']);
  assert.deepEqual(JSON.parse(run(['next','--json'])).decisions,['Keep the data local']);
});

test('verification refreshes evidence when a command stops reporting tests',t=>{
  const {root,run}=cli(t);
  fs.writeFileSync(path.join(root,'sum.mjs'),'export const sum=(a,b)=>a+b;');
  fs.writeFileSync(path.join(root,'checks.mjs'),[
    "import {sum} from './sum.mjs';",
    "import assert from 'node:assert/strict';",
    "if (!process.env.LOOPSAIL_FIXTURE_NO_TESTS) {",
    "  assert.equal(sum(2,3),5);",
    "  console.log('LOOPSAIL_TESTS '+JSON.stringify({total:1,passed:1,skipped:0,failed:0,criteria:[1]}));",
    "}"
  ].join('\n'));
  run(['init','project','--check','node --version','--check','node checks.mjs']);
  run(['done','brief','--criterion','adds values']);
  run(['done','design']);
  run(['done','built']);
  run(['check']);
  run(['done','review','--criterion','1@1 wrong command'],2);
  run(['done','review','--criterion','1@2 sum test']);
  run(['check']);
  assert.ok(JSON.parse(run(['gate'])).passed);
  run(['verify'],0,{LOOPSAIL_FIXTURE_NO_TESTS:'1'});
  assert.deepEqual(JSON.parse(run(['gate'],1)).uncovered,[1]);
});
