import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import {spawnSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {ledger} from '../examples/ledger/backend/server.mjs';
import {createQueue} from '../examples/queue/api.mjs';
import {create,checked} from '../src/workflow.mjs';
import {nextAction} from '../src/guide.mjs';
const cli=fileURLToPath(new URL('../bin/loopsail.mjs',import.meta.url));
function postSplit(port,route,body,split,headers={}) {
  const bytes=Buffer.from(JSON.stringify(body));
  return new Promise((resolve,reject)=>{
    const req=http.request({host:'127.0.0.1',port,path:route,method:'POST',headers:{'Content-Type':'application/json','Content-Length':bytes.length,...headers}},res=>{
      const chunks=[];res.on('data',b=>chunks.push(b));res.on('end',()=>resolve({status:res.statusCode,body:Buffer.concat(chunks).toString('utf8')}));
    });
    req.on('error',reject);req.write(bytes.subarray(0,split));setTimeout(()=>req.end(bytes.subarray(split)),10);
  });
}
async function listening(server){await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));return server.address().port;}
const splitEmoji=bytes=>bytes.indexOf(Buffer.from('\\u{1F9ED}'))+2;
test('Ledger preserves multibyte labels when UTF-8 is split across request chunks',async t=>{
  const server=ledger();const port=await listening(server);t.after(()=>server.close());
  const signup=await postSplit(port,'/signup',{name:'tester',password:'long-enough-password'},15);
  assert.equal(signup.status,200);const token=JSON.parse(signup.body).token;
  const body={label:'Caf\\u00e9 \\u{1F9ED}',cents:250,group:'Other'};
  const item=await postSplit(port,'/entries',body,splitEmoji(Buffer.from(JSON.stringify(body))),{Authorization:'Bearer '+token});
  assert.equal(item.status,201);assert.equal(JSON.parse(item.body).label,body.label);
});
test('Queue preserves multibyte titles when UTF-8 is split across request chunks',async t=>{
  const server=createQueue();const port=await listening(server);t.after(()=>server.close());
  const body={title:'Caf\\u00e9 \\u{1F9ED}'};
  const res=await postSplit(port,'/tasks',body,splitEmoji(Buffer.from(JSON.stringify(body))));
  assert.equal(res.status,201);assert.equal(JSON.parse(res.body).title,body.title);
});
test('Hours rejects malformed, signed, fractional and structurally invalid CSV rows',()=>{
  const py='from hours import totals\r\nfor value in ["", "+5", "-1", "1.5", " 5", "x"]:\r\n try: totals([{"project":"Design","minutes":value}])\r\n except ValueError as e: assert "whole nonnegative minutes" in str(e)\r\n else: raise AssertionError(repr(value)+" accepted")\r\ntry: totals([{"project":"Design","minutes":"5","extra":"bad"}])\r\nexcept ValueError as e: assert "exactly project and minutes" in str(e)\r\nelse: raise AssertionError("extra field accepted")\r\nassert totals([{"project":" Design ","minutes":"65"}]) == {"Design":65}';
  const r=spawnSync(process.platform==='win32'?'python':'python3',['-c',py],{cwd:fileURLToPath(new URL('../examples/hours/',import.meta.url)),encoding:'utf8'});
  assert.equal(r.status,0,r.stderr||r.stdout);
});
test('Missing check executable pauses for prerequisite resolution without consuming a repair',()=>{
  const state=create('compile a program','C',[['missing-cc-for-test']]);
  state.stage='check';
  state.tasks=[{id:'T1',fixes:0}];
  checked(state,[{passed:false,missingExecutable:true,argv:['missing-cc-for-test'],command:'missing-cc-for-test test.c',reason:'ENOENT',output:''}],'revision');
  assert.equal(state.stage,'check');
  assert.equal(state.tasks[0].fixes,0);
  assert.match(state.policy.issue.reason,/missing-cc-for-test/);
  assert.match(nextAction(state,false,''),/Install it or revise the trusted check/);
});
test('Clean requires selected scopes before applying and leaves other findings untouched',t=>{
  const root=fs.mkdtempSync(path.join(tmpdir(),'loopsail cleanup scope '));t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  fs.mkdirSync(path.join(root,'nested'));
  fs.writeFileSync(path.join(root,'nested','one.js'),'const one = 1;   \r\n');
  fs.writeFileSync(path.join(root,'two.js'),'const two = 2;   \r\n');
  const run=args=>spawnSync(process.execPath,[cli,'-C',root,...args],{encoding:'utf8'});
  const denied=run(['clean','--apply','--yes','--check','node --version']);assert.equal(denied.status,2);
  const selected=run(['clean','--apply','--yes','--scope',path.win32.join('nested','one.js'),'--check','node --version']);assert.equal(selected.status,0,selected.stderr);
  assert.equal(fs.readFileSync(path.join(root,'nested','one.js'),'utf8'),'const one = 1;\r\n');
  assert.equal(fs.readFileSync(path.join(root,'two.js'),'utf8'),'const two = 2;   \r\n');
});
