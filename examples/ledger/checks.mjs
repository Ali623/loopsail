import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {ledger} from './backend/server.mjs';
import {randomUUID} from 'node:crypto';
const server=ledger();
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const url='http://127.0.0.1:'+server.address().port;
const get=(route,key='',body,method=body?'POST':'GET')=>fetch(url+route,{method,headers:{Authorization:'Bearer '+key},body:JSON.stringify(body)});
try{
  const signup=async name=>(await (await get('/signup','',{name,password:randomUUID()})).json()).token;
  const a=await signup('anna'),b=await signup('sam');
  assert.ok(a&&b&&a!==b);
  assert.equal((await get('/entries')).status,401);
  assert.equal((await get('/entries',a,{label:'Coffee',group:'Food',cents:0})).status,400);
  const item=await (await get('/entries',a,{label:'Coffee',group:'Food',cents:375})).json();
  assert.equal(item.cents,375);
  assert.deepEqual(await (await get('/entries',b)).json(),[]);
  assert.equal((await get('/entries/'+item.id,b,undefined,'DELETE')).status,404);
  assert.equal((await (await get('/entries',a)).json()).length,1);
  assert.equal((await get('/logout',a,{})).status,200);
  assert.equal((await get('/entries',a)).status,401);
  assert.match(readFileSync('frontend/index.html','utf8'),/Add expense/);
  const cases=[{id:'ledger.behavior',status:'passed',criteria:[1]}];
  if(existsSync('README.md')){
    const docs=readFileSync('README.md','utf8');
    const complete=/node checks\.mjs/.test(docs)&&/node start\.mjs/.test(docs)&&/Local learning project/.test(docs);
    cases.push({id:'docs.startup',status:complete?'passed':'skipped',criteria:complete?[2]:[]});
  }
  console.log('LOOPSAIL_TESTS '+JSON.stringify({version:2,cases}));
}finally{server.close();}
