import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {focus} from '../src/focus.mjs';
import {inventory} from '../src/guard.mjs';
import {read,save} from '../src/project.mjs';

function fixture(t) {
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'loopsail-focus-'));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  const write=(name,body)=>{
    fs.mkdirSync(path.dirname(path.join(root,name)),{recursive:true});
    fs.writeFileSync(path.join(root,name),body);
  };
  write('main.mjs',"import {value} from './src/helper';\nconsole.log(value);");
  write('src/helper.js',"import '../main.mjs';\nexport const value = 42;");
  write('unused.js','const unused = true;');
  return {root,write};
}

test('focus orders roots before imports, deduplicates cycles and limits source bytes',t=>{
  const {root}=fixture(t);
  const scope=['main.mjs','unused.js'];
  const first=focus(root,{scope});
  assert.deepEqual(first.files.map(f=>f.path),['main.mjs','unused.js','src/helper.js']);
  assert.equal(first.files.at(-1).via,'main.mjs');
  assert.equal(first.revision,null);
  assert.equal(first.files[0].content,undefined);
  assert.equal(fs.existsSync(path.join(root,'.loopsail-kit')),false);
  const limit=first.files[0].bytes;
  const small=focus(root,{scope,source:true,'max-bytes':limit});
  assert.equal(small.bytes,limit);
  assert.equal(small.omitted,2);
  assert.equal(small.files.length,1);
  assert.equal(Buffer.byteLength(small.files[0].content),limit);
  assert.throws(()=>focus(root,{scope,'max-bytes':400000}),/max-bytes/);
  assert.throws(()=>focus(root,{scope:['..']}),/relative/);
});

test('incremental metadata cache handles additions, edits, removal and invalid indexes',t=>{
  const {root,write}=fixture(t);
  const options={scope:['main.mjs'],yes:true};
  const rev=inventory(root).revision;
  assert.equal(focus(root,options).index.scanned,3);
  assert.equal(inventory(root).revision,rev);
  assert.equal(focus(root,options).index.reused,3);
  write('src/helper.js',"import './new.js';");
  write('src/new.js','newFile();');
  const changed=focus(root,options);
  assert.equal(changed.index.scanned,2);
  assert.equal(changed.files.at(-1).path,'src/new.js');
  fs.unlinkSync(path.join(root,'src/new.js'));
  assert.equal(focus(root,options).unresolved,1);
  assert.equal(read(root,'context-index.json').rows.length,3);
  write('.loopsail-kit/context-index.json','{');
  assert.equal(focus(root,options).index.scanned,3);
  assert.equal(focus(root,{...options,refresh:true}).index.reused,0);
});

test('private paths and cache-injected edges cannot select source',t=>{
  const {root,write}=fixture(t);
  write('.env','SHOULD_NEVER_APPEAR');
  write('src/hidden.js',"const password = 'example-only-placeholder';");
  write('src/helper.js',"import '../.env'; import './hidden.js';");
  const options={scope:['main.mjs'],yes:true};
  const first=focus(root,options);
  assert.equal(first.unresolved,2);
  const cache=read(root,'context-index.json');
  assert.doesNotMatch(JSON.stringify(cache),/console\.log|example-only-placeholder|SHOULD_NEVER_APPEAR/);
  cache.rows.find(r=>r.path==='main.mjs').refs=['unused.js'];
  save(root,'context-index.json',cache);
  const fresh=focus(root,{scope:options.scope,source:true});
  assert.deepEqual(fresh.files.map(r=>r.path),['main.mjs','src/helper.js']);
  assert.doesNotMatch(JSON.stringify(fresh),/SHOULD_NEVER_APPEAR|example-only-placeholder/);
  assert.throws(()=>focus(root,{scope:['.env'],source:true}),/No eligible/);
});

test('C quoted includes and Python relative imports resolve within the project',t=>{
  const {root,write}=fixture(t);
  write('main.c','#include "api.h"\n#include <stdlib.h>');
  write('api.h','void api(void);');
  write('pkg/main.py','from .service import run');
  write('pkg/service.py','def run(): pass');
  const result=focus(root,{scope:['main.c','pkg/main.py']});
  assert.deepEqual(result.files.map(r=>r.path),['main.c','pkg/main.py','api.h','pkg/service.py']);
});

test('CLI makes content opt-in and full inventory revisions remain usable',t=>{
  const {root}=fixture(t);
  const cli=fileURLToPath(new URL('../bin/loopsail.mjs',import.meta.url));
  function run(args,code=0) {
    const p=spawnSync(process.execPath,[cli,'context',...args],{cwd:root,encoding:'utf8'});
    assert.equal(p.status,code,p.stderr);
    return p.stdout;
  }
  const revision=JSON.parse(run(['--json'])).revision;
  assert.match(revision,/^[a-f0-9]{64}$/);
  run(['--source','--json'],2);
  run(['--scope','main.mjs','--source'],2);
  assert.doesNotMatch(run(['--scope','main.mjs','--yes','--json']),/console\.log/);
  const focused=JSON.parse(run(['--scope','main.mjs','--source','--json']));
  assert.match(focused.files[0].content,/console\.log/);
  assert.equal(focused.index.reused,3);
  assert.equal(JSON.parse(run(['--json'])).revision,revision);
});

test('large projects return complete UTF-8 files within the configured budget',t=>{
  const {root,write}=fixture(t);
  for(let i=0;i<32;i++)write('other/'+i+'.txt','x'.repeat(32768));
  write('large.js','x'.repeat(400000));
  write('src/value.js','export const value = "\u20ac";');
  const view=focus(root,{scope:['large.js','src/value.js'],source:true,yes:true,'max-bytes':128});
  assert.equal(view.omitted,1);
  assert.equal(view.files[0].path,'src/value.js');
  assert.equal(view.bytes,Buffer.byteLength(view.files[0].content));
  assert.equal(focus(root,{scope:['src/value.js']}).index.scanned,0);
  assert.ok(inventory(root).bytes>1024*1024);
});

test('metadata reuse never substitutes cached bytes for a fresh read',t=>{
  const {root}=fixture(t);
  const scope=['main.mjs'];
  focus(root,{scope,yes:true});
  const data=read(root,'context-index.json');
  data.rows.find(r=>r.path==='main.mjs').hash='0'.repeat(64);
  save(root,'context-index.json',data);
  assert.throws(()=>focus(root,{scope,source:true}),/Selection changed/);
  const fresh=focus(root,{scope,source:true,refresh:true,yes:true});
  assert.match(fresh.files[0].content,/console/);
  assert.equal(focus(root,{scope,source:true}).index.reused,3);
});
