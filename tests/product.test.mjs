import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {applyFiles,inventory,recover} from '../src/guard.mjs';
import {fingerprint,digest} from '../src/util.mjs';
import {read,save} from '../src/project.mjs';
import {isolated} from '../src/managed.mjs';
import {make} from '../src/recipes.mjs';
import {preview} from '../src/visual.mjs';

const cli=fileURLToPath(new URL('../bin/loopsail.mjs',import.meta.url));
const worker=fileURLToPath(new URL('../examples/managed-worker.mjs',import.meta.url));
function fixture(t){
  const root=fs.mkdtempSync(path.join(tmpdir(),'loop products '));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  function exec(args,code=0,cwd=root){
    const r=spawnSync(process.execPath,[cli,...args],{cwd,encoding:'utf8',timeout:30000});
    assert.equal(r.status,code,args.join(' ')+'\n'+r.stderr+r.stdout);
    return r.stdout+r.stderr;
  }
  const p=n=>path.join(root,n);
  return {root,exec,p,write:(n,data)=>fs.writeFileSync(p(n),data)};
}
test('Provider install is idempotent and preserves human and modified instructions',t=>{
  const {root,exec,p,write}=fixture(t);
  write('CLAUDE.md','human');
  exec(['install','--agent','claude','--dry-run']);
  assert.ok(!fs.existsSync(p('.loopsail-kit')));
  for(let n=0;n<2;n++)exec(['install','--agent','claude','--yes']);
  assert.equal(fs.readFileSync(p('CLAUDE.md'),'utf8'),'human');
  assert.equal(read(root,'install.json').provider,'claude');
  assert.ok(!fs.existsSync(p('.loopsail')));
  exec(['configure','--agent','codex','--yes']);
  assert.ok(!fs.existsSync(p('.claude/skills/loopsail/SKILL.md')));
  assert.ok(fs.existsSync(p('AGENTS.md')));
  exec(['start','Read a CSV','--type','cli']);
  assert.match(exec(['next']),/CONFIRM/);
  exec(['approve']);
  write('AGENTS.md','new content');
  exec(['uninstall','--yes']);
  assert.equal(fs.readFileSync(p('AGENTS.md'),'utf8'),'new content');
  assert.equal(JSON.parse(exec(['next','--json'])).stage,'build');
});
test('Web plan includes a theme and provider choice is separate',t=>{
  const {exec,p}=fixture(t);
  exec(['start','Build a volunteer calendar','--type','web','--team','small-team','--theme','dark']);
  assert.equal(JSON.parse(exec(['next','--json'])).profile.review,'peer');
  assert.ok(fs.existsSync(p('.loopsail-kit/preview.html')));
  exec(['preview','minimal']);
  assert.equal(JSON.parse(exec(['next','--json'])).profile.theme,'minimal');
  exec(['dashboard']);
  assert.ok(fs.existsSync(p('.loopsail-kit/report.html')));
  exec(['alert','Backend response slow']);
  exec(['alert','Backend response slow']);
  assert.deepEqual(JSON.parse(exec(['report','--json'])).alerts,['Backend response slow']);
});
test('Sensitive project requires access control',t=>{
  fixture(t).exec(['start','Appointments','--data','sensitive','--login','none'],2);
});
test('HTML report samples escape user input',()=>{
  assert.ok(!preview('dark','<script>x()</script>').includes('<script>'));
  assert.throws(()=>preview('unknown','title'));
});
test('Context excludes secret files, private text and hidden trees',t=>{
  const {root,write,exec}=fixture(t);
  write('.env','DO_NOT_SHARE');write('data.js','token = "'+'x'.repeat(16)+'"');
  write('ok.py','print(1)');
  const doc=inventory(root,true);
  assert.equal(doc.files.length,1);
  assert.equal(doc.issues.length,1);
  assert.doesNotMatch(exec(['audit','--json'],1),/DO_NOT_SHARE|xxxxxxxxx/);
});
test('Whole-file protocol enforces base, scope, text, paths and revision',t=>{
  const {root,write}=fixture(t);
  write('old.js','before');
  const hash=fingerprint(root);
  const edit={path:'old.js',base:digest('before'),content:'after'};
  const apply=(row,scope)=>applyFiles(root,{files:[row]},scope??[row.path],hash);
  for(const key of ['../oops','/absolute','.git/config','.env','src/../file','dist/file','CON','evil\\x','x/AGENTS.md']){
    assert.throws(()=>apply({...edit,path:key,base:null}));
  }
  assert.throws(()=>apply({...edit,base:null}));
  assert.throws(()=>apply(edit,['src']));
  assert.throws(()=>apply({...edit,content:'*** Begin Patch\n'}));
  assert.throws(()=>applyFiles(root,{files:[edit],patch:'x'},['old.js'],hash));
  assert.deepEqual(apply(edit),['old.js']);
  assert.throws(()=>apply(edit),/Stale project/);
  recover(root,true);
  assert.equal(fingerprint(root),hash);
});
test('Whole-file protocol refuses a symlinked parent',{skip:process.platform==='win32'},t=>{
  const {root,p}=fixture(t);
  fs.symlinkSync(root,p('shortcut'));
  assert.throws(()=>applyFiles(root,{files:[{path:'shortcut/x',base:null,content:'x'}]},['shortcut'],fingerprint(root)),/link/);
});
test('Rollback protects later changes and restores interrupted writes',t=>{
  const {root,p,write}=fixture(t);
  write('index.js','old');
  applyFiles(root,{files:[{path:'index.js',base:digest('old'),content:'new'}]},['index.js'],fingerprint(root));
  write('index.js','local');
  assert.throws(()=>recover(root,true),/Local edits/);
  write('index.js','new');
  save(root,'transaction.json',read(root,'checkpoint.json'));
  recover(root);
  assert.equal(fs.readFileSync(p('index.js'),'utf8'),'old');
});
test('Clean can detect without editing and restore a failed change',t=>{
  const {exec,p,write}=fixture(t);
  write('index.js','const x = 1;   \n');
  write('check.mjs',"import fs from 'node:fs'; if(!fs.readFileSync('index.js','utf8').includes('   '))process.exit(1);");
  assert.match(exec(['rescue']),/trailing whitespace/);
  exec(['clean','--apply','--yes','--scope','index.js','--check','node check.mjs'],1);
  assert.equal(fs.readFileSync(p('index.js'),'utf8'),'const x = 1;   \n');
  exec(['clean','--apply','--yes','--check','node --version'],2);
  assert.equal(fs.readFileSync(p('index.js'),'utf8'),'const x = 1;   \n');
  exec(['clean','--apply','--yes','--scope','index.js','--check','node --version']);
  assert.equal(fs.readFileSync(p('index.js'),'utf8'),'const x = 1;\n');
});
test('Matching declared contracts across workspace components',t=>{
  const {p,exec}=fixture(t);
  for(const id of ['api','web']){
    fs.mkdirSync(p(id));
    exec(['workspace','add','--id',id,'--path',id,'--contract','orders']);
  }
  assert.equal(JSON.parse(exec(['sync'])).matchingDeclaredContracts,true);
  exec(['workspace','add','--id','web','--path','web','--contract','other']);
  assert.equal(JSON.parse(exec(['sync'],1)).matchingDeclaredContracts,false);
});
test('Local git claims coordinate across two worktrees',t=>{
  const {exec,p,root}=fixture(t);
  const git=(...args)=>assert.equal(spawnSync('git',args,{cwd:root}).status,0);
  git('init','-q');
  git('-c','user.name=Tester','-c','user.email=local@example.invalid','commit','-qm','Initial','--allow-empty');
  const args=['--id','T1','--owner','sam'];
  exec(['team','claim',...args]);
  const dir=JSON.parse(exec(['team','worktree',...args])).worktree;
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  exec(['team','claim',...args],2,dir);
  exec(['team','release','--id','T1','--owner','lee'],2);
  exec(['team','release',...args],0,dir);
  assert.deepEqual(JSON.parse(exec(['team','list'])),[]);
});
for(const recipe of ['ledger','queue','hours'])test('Offline '+recipe+' repairs checks and review, verifies and reports', async t=>{
  const {root,exec,p,write}=fixture(t);
  const s=await make(recipe,root,()=>{});
  assert.equal(s.stage,'ready');
  assert.equal(s.tasks.reduce((n,k)=>n+k.fixes,0),2);
  assert.ok(fs.existsSync(p('.loopsail-kit/report.html')));
  exec(['verify']);
  assert.equal(JSON.parse(exec(['gate','--strict'])).passed,true);
  if(recipe==='ledger'){
    for(const id of ['frontend','backend']){
      assert.equal(JSON.parse(exec(['deploy',id])).preview,true);
      assert.ok(fs.existsSync(JSON.parse(exec(['deploy',id,'--yes'])).localSnapshot));
    }
    write('late.txt','change');
    exec(['deploy','backend'],2);
  }
});
function bubble(){
  if(process.platform!=='linux'||!fs.existsSync('/usr/bin/bwrap'))return false;
  const {args,env}=isolated(['true']);
  return spawnSync(args[0],args.slice(1),{env}).status===0;
}
const canRun=bubble();
test('Confined provider cannot write to a host project',{skip:!canRun},t=>{
  const {p}=fixture(t);
  const {args,env}=isolated(['node','-e',"require('fs').writeFileSync(process.argv[1],'unsafe')",p('bad')]);
  const r=spawnSync(args[0],args.slice(1),{env,encoding:'utf8'});
  assert.notEqual(r.status,0);assert.ok(!fs.existsSync(p('bad')));
});
test('Managed roles perform two independent repairs',{skip:!canRun},t=>{
  const {exec}=fixture(t);
  const run=['run','--worker',worker,'--scope','double.mjs','--scope','checks.mjs'];
  exec(['init','Double a number','--check','node checks.mjs']);
  exec(run,1);
  exec(['approve']);
  assert.match(exec(run),/READY/);
  exec(['verify']);
  for(const event of ['qa-passed','security-passed','review-failed','check-failed','accepted'])
    assert.match(exec(['report']),new RegExp(event));
});
