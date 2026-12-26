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
