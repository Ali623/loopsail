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

import {route} from '../src/assistant-router.mjs';
test('explicit modes require approval and checks, stop at story and repair boundaries',()=>{
  const s={stage:'build',index:0,cycle:1,history:[],checks:[]};
  assert.throws(()=>route(s,false,'auto'));
  s.history.push({type:'approved',cycle:1});
  assert.throws(()=>route(s,false,'story'));
  s.checks=[['node','test.mjs']];
  assert.equal(route(s,false,'story').window.from,1);
  const step=mode=>route(s,false,mode,null,'1').window;
  s.history.push({type:'accepted',cycle:1,task:1});
  s.index++;
  assert.match(step('story').stopped,/Story/);
  assert.equal(step('auto').stopped,null);
  s.stage='fix';
  s.history.push(...Array(3).fill({type:'fixed',cycle:1,task:2}));
  assert.match(step('auto').stopped,/Repair/);
  s.history.push(...Array(36).fill({type:'built',cycle:1}));
  assert.match(step('auto').stopped,/Transition/);
  assert.throws(()=>route(s,false,'auto',null,'999'));
  assert.throws(()=>route(s,false,'build',null,'1'));
});
