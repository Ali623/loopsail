import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {spawnSync} from 'node:child_process';
import {create} from '../src/workflow.mjs';
import {fingerprint} from '../src/util.mjs';
import {applyFiles} from '../src/guard.mjs';
import {save} from '../src/project.mjs';
import {present,managed,confinedChecks,isolated} from '../src/managed.mjs';
import {validateVisibleEdits,withCheckWorkspace} from '../src/managed-source.mjs';

function fixture(t) {
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'loopsail-managed-source-'));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  function write(key,text) {
    const file=path.join(root,key);
    fs.mkdirSync(path.dirname(file),{recursive:true});
    fs.writeFileSync(file,text);
  }
  write('src/main.mjs',"import '../lib/helper.mjs';");
  write('lib/helper.mjs','export const count=42;');
  write('outside.txt','a'.repeat(400*1024));
  write('independent-tests/check.mjs',[
    "import fs from 'node:fs';",
    "import assert from 'node:assert/strict';",
    "assert.equal(fs.readFileSync('outside.txt','utf8').length,409600);",
    "assert.equal(fs.existsSync('.env'),false);"
  ].join('\n'));
  write('.env','never copy this');
  const state=create('goal','any',[['node','independent-tests/check.mjs']]);
  const view=(extra={})=>present(root,state,'developer',['src'],{focus:['src'],...extra});
  return {root,write,state,view};
}

test('managed focus separates reading from write authority and fingerprints the full tree',t=>{
  const {root,view,write}=fixture(t);
  assert.throws(()=>view({focus:undefined}),/384 KiB/);
  assert.throws(()=>view({maxBytes:30}),/exceed/);
  const data=view();
  assert.equal(data.revision,fingerprint(root));
  assert.equal(data.coverage.partial,true);
  assert.equal(data.coverage.eligible,4);
  assert.deepEqual(data.source.map(f=>f.path),['src/main.mjs','lib/helper.mjs']);
  assert.ok(!JSON.stringify(data).includes('never copy this'));
  const helper=data.source[1];
  const reply={files:[{path:helper.path,base:helper.hash,content:'changed'}]};
  validateVisibleEdits(reply,data);
  assert.throws(()=>applyFiles(root,reply,data.scope,data.revision,true),/Outside approved scope/);
  write('outside.txt','changed outside selection');
  assert.throws(()=>applyFiles(root,reply,['lib'],data.revision,true),/Stale project revision/);
});

test('managed checks include non-selected files, detect external failures and clean up',async t=>{
  const {root,write,state}=fixture(t);
  let location;
  const check=async (work,project)=>{
    location=work;
    assert.equal(project.files,4);
    assert.equal(project.revision,fingerprint(root));
    const [cmd]=state.checks;
    return spawnSync(process.execPath,cmd.slice(1),{cwd:work}).status;
  };
  assert.equal(await withCheckWorkspace(root,check),0);
  assert.equal(fs.existsSync(location),false);
  write('outside.txt','broken');
  assert.equal(await withCheckWorkspace(root,check),1);
  await assert.rejects(withCheckWorkspace(root,work=>{
    location=work;
    throw new Error('test interruption');
  }),/test interruption/);
  assert.equal(fs.existsSync(location),false);
});

test('fresh managed inputs reject excluded secrets and oversized files even outside focus',async t=>{
  const {root,view,write}=fixture(t);
  save(root,'context-index.json',{version:1,rows:[]});
  write('other.js',"const password = 'dummy-only-placeholder';");
  assert.throws(view,/potential secrets/);
  await assert.rejects(withCheckWorkspace(root,()=>assert.fail()),/potential secrets/);
  write('other.js','x'.repeat(512*1024+1));
  assert.throws(view,/per-file limit/);
  await assert.rejects(withCheckWorkspace(root,()=>assert.fail()),/per-file limit/);
});

test('managed edits and review stay within operator-selected inputs',t=>{
  const {state,view}=fixture(t);
  const data=view();
  const proposed=(path,base=null,content='new')=>validateVisibleEdits({files:[{path,base,content}]},data);
  proposed('src/new.mjs');
  assert.throws(()=>proposed('outside.txt','hash'),/outside focused/);
  assert.throws(()=>proposed('new.mjs'),/outside focused/);
  assert.throws(()=>proposed('src/big.mjs',null,'x'.repeat(100000)),/review limits/);
  state.history.push({type:'files',task:1,cycle:1,paths:['independent-tests/check.mjs']});
  assert.throws(view,/Current task changed/);
  assert.equal(view({focus:['src','independent-tests']}).source.length,3);
});

test('resuming a focused cycle never defaults to sending every file',async t=>{
  const {root,state}=fixture(t);
  state.history.push({type:'managed-run',cycle:1,selection:{scopes:['src']}});
  await assert.rejects(managed({root},state,{}),/explicit --focus/);
});

function canIsolate() {
  if(process.platform!=='linux'||!fs.existsSync('/usr/bin/bwrap'))return false;
  const {args,env}=isolated(['true']);
  return spawnSync(args[0],args.slice(1),{env}).status===0;
}

test('Bubblewrap checks see the whole eligible workspace beyond 384 KiB',{skip:!canIsolate()},async t=>{
  const {root,state,write}=fixture(t);
  const run=async()=> (await confinedChecks(root,state.checks,10))[0];
  const result=await run();
  assert.ok(result.passed,result.output);
  assert.equal(result.workspace.files,4);
  write('outside.txt','broken');
  assert.equal((await run()).passed,false);
});
