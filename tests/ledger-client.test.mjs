// Exercises the browser controller with a tiny DOM substitute and a real loopback API.
// Layout and browser behavior are covered separately by scripts/browser-smoke.py.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
import {ledger} from '../examples/ledger/backend/server.mjs';

test('Client creates accounts, manages expenses, signs out and signs back in',async t=>{
  const server=ledger();
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  t.after(()=>server.close());
  const base='http://127.0.0.1:'+server.address().port;
  const html=fs.readFileSync(new URL('../examples/ledger/frontend/index.html',import.meta.url),'utf8');
  class Element {
    constructor(){this.children=[];this.fields={};this.textContent='';}
    set textContent(value){this.text=value;this.children=[];}
    get textContent(){return this.text;}
    append(...items){this.children.push(...items);}
    replaceChildren(){this.children=[];}
    setAttribute(){}
    reset(){this.fields={};}
  }
  const elements=Object.fromEntries([...html.matchAll(/id="(\w+)"/g)].map(m=>[m[1],new Element()]));
  const document={getElementById:key=>elements[key],createElement:()=>new Element()};
  const src=fs.readFileSync(new URL('../examples/ledger/frontend/client.js',import.meta.url),'utf8');
  vm.runInNewContext(src,{document,FormData:class {constructor(e){return Object.entries(e.fields);}},
    fetch:(url,opts)=>fetch(base+new URL(url).pathname,opts)});
  const action=(fn,value)=>fn({preventDefault(){},submitter:{value}});
  const {auth,entry,exit,book,total,count,rows,error}=elements;
  async function login(name,method){
    auth.fields={name,password:name.repeat(10)};
    await action(auth.onsubmit,method);
    assert.equal(error.textContent,'');assert.equal(book.hidden,false);
  }
  await login('Sam','signup');
  for(const amount of ['12','39.90','6.80']){
    entry.fields={amount,label:'Tickets',group:'Travel'};
    await action(entry.onsubmit);
  }
  assert.match(total.textContent,/58\.70/);
  await action(rows.children[0].children[2].onclick);
  assert.equal(count.textContent,'2 purchases');
  await action(exit.onclick);
  await login('Anna','signup');
  assert.equal(count.textContent,'0 purchases');
  await action(exit.onclick);
  await login('Sam','login');
  assert.equal(count.textContent,'2 purchases');
});
