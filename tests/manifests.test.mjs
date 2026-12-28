import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {testManifest} from '../src/manifests.mjs';
import {assessment} from '../src/evidence.mjs';
import {create,result,checked} from '../src/workflow.mjs';

test('50 tasks share one manifest and detect a rename without inventing legacy evidence',t=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'loopsail-manifests-'));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  const write=(file,data)=>fs.writeFileSync(path.join(root,file),data);
  write('math.test.mjs','original test source');
  const s=create('Math','JS',[['node','--test']]);
  result(s,{summary:'math',criteria:['sum']});
  result(s,{design:'verify',tasks:Array.from({length:50},(_,i)=>({title:'task '+i,acceptance:'sum'}))});
  const runs=[{passed:true,command:'node --test',argv:s.checks[0],tests:[{passed:1,failed:0,criteria:[]}]}];
  const start=performance.now();
  for(let i=0;i<50;i++) {
    result(s,{summary:'built'});
    checked(s,runs,'source');
    s.verification.manifest=testManifest(root,s);
    result(s,{summary:'accepted',verdict:'pass',evidence:[{criterion:1,detail:'sum test'}]});
  }
  write('math.mjs','unrelated source change');
  checked(s,runs,'final');
  s.verification.manifest=testManifest(root,s);
  const end=performance.now();
  assert.equal(assessment(s).issues.length,0);
  assert.equal(Object.keys(s.testManifests).length,1);
  assert.ok(!JSON.stringify(s).includes('original test source'));
  const legacy=structuredClone(s);
  delete legacy.testManifests;
  delete legacy.verification.manifest;
  for (const task of legacy.tasks) delete task.testManifest;
  const bytes=obj=>Buffer.byteLength(JSON.stringify(obj));
  t.diagnostic(JSON.stringify({tasks:50,manifestRunsMs:end-start,assessmentMs:performance.now()-end,
    stateBytes:bytes(s),withoutManifestsBytes:bytes(legacy)}));
  assert.equal(assessment(legacy).issues[0].code,'command-only');
  assert.equal(assessment(legacy).readiness,'reviewed-with-evidence');
  fs.renameSync(path.join(root,'math.test.mjs'),path.join(root,'renamed.test.mjs'));
  s.verification.manifest=testManifest(root,s);
  assert.equal(assessment(s).issues.filter(i=>i.code==='tests-changed').length,50);
  assert.equal(assessment(s).readiness,'checks-only');
});
