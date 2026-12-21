import assert from 'node:assert/strict';
import {createQueue} from './api.mjs';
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
  console.log('PASS | invalid input, creation, 404, completion');
}finally{app.close();}
