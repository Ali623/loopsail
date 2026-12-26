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
