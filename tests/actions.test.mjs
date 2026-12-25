import test from 'node:test';
import assert from 'node:assert/strict';
import {available,actions} from '../src/actions.mjs';

test('recommend only valid actions and prioritize blockers and stale evidence',()=>{
  assert.equal(available(null)[0],'start');
  for(const [stage,action] of Object.entries({brief:'start',plan:'plan',confirm:'approve',build:'build',
    check:'check',review:'review',fix:'fix',final:'check',ready:'verify'})){
    const list=available({stage});
    assert.equal(list[0],action);
    assert.ok(list.every(name=>Object.hasOwn(actions,name)));
    assert.equal(list.includes('approve'),stage==='confirm');
    assert.equal(list.includes('revise'),stage==='confirm');
    assert.equal(available({stage,blocker:'question'})[0],'answer');
  }
  assert.equal(available({stage:'ready'},true)[0],'reopen');
  assert.ok(!available({stage:'check',managed:true}).includes('check'));
});
