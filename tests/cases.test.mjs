import assert from 'node:assert/strict';
import test from 'node:test';
import {readResults} from '../src/test-results.mjs';
import {runChecks} from '../src/process.mjs';
import {observation,gate} from '../src/evidence.mjs';

const line = cases => 'LOOPSAIL_TESTS '+JSON.stringify({version:2,cases});
const a = {id:'sum',status:'passed',criteria:[1]};
const b = {id:'difference',status:'passed',criteria:[1]};
const command = ['check'];
const result = cases => ({argv:command,command:'check',passed:true,tests:readResults(line(cases)).summaries});

test('portable cases reject malformed, failed, empty, skipped-only and duplicate reports',async()=>{
  for (const cases of [[],[a,a],[{...a,status:'failed'}],[{...a,status:'skipped'}],
    [{...a,criteria:[0]}],[{...a,criteria:[1,1]}],[{...a,id:''}],[{...a,status:'unknown'}]]) {
    assert.ok(readResults(line(cases)).failure);
  }
  const [check]=await runChecks([command],async()=>({passed:true,stdout:line([a]),stderr:line([a])}),()=>{});
  assert.equal(check.passed,false);
  assert.match(check.reason,/duplicate/);
});

test('strict gate rejects skipped or reassigned cases and ambiguous final runs',()=>{
  const verification={results:[result([a,b])],fingerprint:'rev'};
  const entry={criterion:1,...observation(verification,1)};
  const state={checks:[command],brief:{criteria:['math']},stage:'ready',cycle:1,verification,
    tasks:[{id:'T1',done:true,reviewChecks:['check'],evidence:[entry]}]};
  const scan={revision:'rev',implementationFiles:1,issues:[]};
  assert.ok(gate(state,scan,true).passed);
  for (const changed of [{...a,status:'skipped'},{...a,criteria:[2]}]) {
    verification.results=[result([changed,b])];
    assert.ok(gate(state,scan).passed);
    assert.ok(!gate(state,scan,true).passed);
  }
  state.checks.push(command);
  verification.results=[result([a,b]),result([a,b])];
  assert.ok(!gate(state,scan,true).passed);
});
