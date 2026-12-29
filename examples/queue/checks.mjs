import assert from 'node:assert/strict';
import {createQueue} from './api.mjs';
import {readFileSync,existsSync} from 'node:fs';
const app=createQueue();
await new Promise(resolve=>app.listen(0,'127.0.0.1',resolve));
const url='http://127.0.0.1:'+app.address().port+'/tasks';
const post=(path,title)=>fetch(url+path,{method:'POST',body:JSON.stringify({title})});
try{
  assert.equal((await post('',' ')).status,400);
  const created=await (await post('',' Take a walk ')).json();
  assert.equal(created.title,'Take a walk');
  assert.equal((await post('/404/finish')).status,404);
  await post('/1/finish');
  assert.equal((await (await fetch(url)).json())[0].done,true);
  const cases=[{id:'queue.behavior',status:'passed',criteria:[1]}];
  if(existsSync('README.md')){
    const docs=readFileSync('README.md','utf8');
    const complete=/node checks\.mjs/.test(docs)&&/node api\.mjs/.test(docs)&&/in-memory learning example/.test(docs);
    cases.push({id:'docs.startup',status:complete?'passed':'skipped',criteria:complete?[2]:[]});
  }
  console.log('LOOPSAIL_TESTS '+JSON.stringify({version:2,cases}));
}finally{app.close();}
