import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const cli=process.env.LOOPSAIL_TEST_CLI || fileURLToPath(new URL('../bin/loopsail.mjs',import.meta.url));
function fixture(t) {
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'loopsail project '));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  const file=key=>path.join(root,key);
  const write=(key,text)=>fs.writeFileSync(file(key),text);
  const read=key=>fs.readFileSync(file(key),'utf8');
  function exec(program,args,status=0,extra={}) {
    const env={...process.env,GIT_CEILING_DIRECTORIES:path.dirname(root),...extra};
    delete env.NODE_TEST_CONTEXT;
    const r=spawnSync(program,args,{cwd:root,env,encoding:'utf8',timeout:30000});
    assert.equal(r.status,status,args.join(' ')+'\n'+r.stderr+r.stdout);
    return status===2?r.stderr:r.stdout;
  }
  const run=(args,status,env)=>exec(process.execPath,[cli,...args],status,env);
  const json=(...args)=>JSON.parse(run(...args));
  const git=(...args)=>exec('git',['-c','user.name=Tester','-c','user.email=test@example.com',...args]);
  return {root,file,read,write,run,json,git};
}

test('inspection preserves dirty work, index bytes and privacy, including nested roots',t=>{
  const {file,write,read,json,git}=fixture(t);
  git('init','-b','main');
  fs.mkdirSync(file('nested'));
  write('nested/old name.mjs','original');
  write('.gitignore','.env\n');
  git('add','.');
  git('commit','-m','initial');
  git('mv','nested/old name.mjs','nested/new name.mjs');
  write('nested/new name.mjs','edited');
  write('nested/notes here','untracked');
  write('nested/.env','hidden');
  write('nested/package.json',JSON.stringify({scripts:{test:'node boom.mjs'}}));
  write('nested/boom.mjs',"import fs from 'node:fs';fs.writeFileSync('executed','yes')");
  const index=fs.readFileSync(file('.git/index'));
  const info=json(['-C','nested','rescue','--json']).inspection;
  assert.equal(info.git.branch,'main');
  assert.ok(info.git.staged.includes('new name.mjs'));
  assert.ok(info.git.unstaged.includes('new name.mjs'));
  assert.ok(info.git.untracked.includes('notes here'));
  assert.ok(!JSON.stringify(info).includes('.env'));
  assert.deepEqual(fs.readFileSync(file('.git/index')),index);
  assert.equal(read('nested/new name.mjs'),'edited');
  assert.equal(read('nested/notes here'),'untracked');
  for(const name of ['executed','.loopsail','.loopsail-kit','AGENTS.md']) assert.ok(!fs.existsSync(file('nested/'+name)));
  git('switch','--detach');
  assert.equal(json(['rescue','--json']).inspection.git.branch,null);
});

test('empty folder, missing git and bounded caller hints are explicit',t=>{
  const {json,write}=fixture(t);
  assert.equal(json(['rescue','--json']).inspection.git.status,'absent');
  assert.equal(json(['rescue','--json'],0,{PATH:''}).inspection.git.status,'unknown');
  write('a.mjs',"import './b.mjs';import './missing.mjs';");
  write('b.mjs',"import './a.mjs';");
  write('a.test.mjs',"import './a.mjs';");
  const info=json(['rescue','--json','--scope','a.mjs']).inspection;
  assert.ok(info.impact.files.some(f=>f.path==='a.test.mjs' && f.reason==='test imports a.mjs'));
  assert.ok(info.impact.unresolved);
  assert.equal(new Set(info.impact.files.map(f=>f.path)).size,info.impact.files.length);
});

function confirm(json,args,status=0) {
  const preview=json(args);
  return json([...args,'--yes','--revision',preview.revision],status);
}
const checks=[
  "import {order,refund} from './orders.mjs';",
  "const cases=[['duplicate',order()],['refund',refund()]].map(([id,ok])=>({id,status:ok?'passed':'failed',criteria:[1]}));",
  "console.log('LOOPSAIL_TESTS '+JSON.stringify({version:2,cases}));",
  "if(cases.some(c=>c.status==='failed')) process.exitCode=1;"
].join('\n');
const code=(a,b)=>'export const order=()=>'+a+', refund=()=>'+b+';';
for(const useGit of [true,false])test('existing order defect resumes, distinguishes equal failure totals and preserves prior work, git='+useGit,t=>{
  const {file,read,write,run,json,git}=fixture(t);
  write('orders.mjs',code(false,true));
  write('checks.mjs',checks);
  write('draft','original');
  if(useGit){
    git('init','-b','main');
    git('add','.');
    git('commit','-m','initial');
    git('switch','-c','feature/orders');
    write('draft','staged');
    git('add','draft');
    write('draft','also edited');
  }
  write('private-note.txt','leave alone');
  run(['changes','--yes']);
  const old=read('.loopsail-kit/index.json');
  run(['init','Reject duplicate orders','--existing','--check','node checks.mjs']);
  assert.equal(json(['next','--json']).next,'loopsail baseline');
  const args=['baseline','--scope','orders.mjs'];
  const preview=json(args);
  assert.equal(preview.environment,'host');
  run(['note','Keep previous changes']);
  assert.match(run([...args,'--yes','--revision',preview.revision],2),/stale/);
  const capture=confirm(json,args,1);
  assert.equal(capture.failed,true);
  assert.equal(json(['planning']).baseline.checks[0].status,'failed');
  assert.equal(read('.loopsail-kit/index.json'),old);
  run(['done','An order should only be accepted once']);
  run(['done','Reproduce with a regression test and repair']);
  if(useGit) {
    git('switch','-c','feature/moved');
    run(['approve'],1);
    assert.ok(json(['baseline','review']).delta.branchChanged);
    confirm(json,['baseline','review']);
  }
  run(['approve']);
  write('orders.mjs',code(true,false));
  run(['done','First repair']);
  run(['check','--check','node --version'],2);
  run(['check'],1);
  const view=json(['report','--compare','--json']);
  assert.deepEqual(view.comparison.rows[0].cases.map(c=>c.change),['fixed','regression']);
  assert.equal(view.stale,false);
  assert.equal(json(['next','--json']).stage,'fix');
  write('orders.mjs',code(true,true));
  run(['done','Restored refunds']);
  run(['check']);
  run(['done','Reviewed duplicate orders','--criterion','1 duplicate rejected']);
  run(['check']);
  assert.match(run(['verify']),/duplicate fixed/);
  assert.ok(json(['gate','--strict']).passed);
  const report=json(['report','--compare','--json']);
  assert.deepEqual(report.changes.changed,['orders.mjs']);
  assert.equal(report.summary.cases.fixed,1);
  assert.doesNotMatch(run(['report','--summary']),/draft|private-note|orders.mjs|checks.mjs|LOOPSAIL_TESTS/);
  assert.equal(json(['report','--summary','--public-goal','Prevent duplicate orders']).goal,'Prevent duplicate orders');
  run(['report','--summary','--public-goal','/private/location'],2);
  run(['dashboard']);
  assert.match(read('.loopsail-kit/report.html'),/duplicate fixed/);
  assert.equal(read('private-note.txt'),'leave alone');
  if(useGit){
    assert.equal(git('show',':draft'),'staged');
    assert.equal(read('draft'),'also edited');
  }
  run(['new','Another change']);
  assert.equal(json(['report','--compare','--json']).comparison.available,false);
});

test('failed capture preserves prior record, reports unrun commands and honors a timeout',t=>{
  const {write,json,run}=fixture(t);
  write('wait.mjs','setTimeout(()=>{},5000)');
  run(['init','change','--existing']);
  confirm(json,['baseline','--manual','Observed a duplicate']);
  write('change.mjs',"import fs from 'node:fs';fs.writeFileSync('changed','yes')");
  const args=['baseline','--check','node change.mjs'];
  const preview=json(args);
  assert.match(run([...args,'--yes','--revision',preview.revision],2),/Previous baseline retained/);
  assert.equal(json(['report','--json']).baseline.manual,'Observed a duplicate');
  const timeout=confirm(json,['baseline','--timeout','1','--check','node wait.mjs','--check','node --version'],1);
  assert.match(timeout.results[0].reason,/timeout/);
  assert.equal(timeout.results[1].status,'unrun');
  assert.ok(json(['report','--json']).history.some(e=>e.type==='baseline-replaced'));
});

test('managed capture cannot fall back to host and missing tools are failures',t=>{
  const {run,json}=fixture(t);
  run(['init','change','--existing']);
  const args=['baseline','--check','missing-loopsail-binary-778'];
  if(process.platform!=='linux'){
    const preview=json([...args,'--managed']);
    assert.match(run([...args,'--managed','--yes','--revision',preview.revision],2),/Bubblewrap/);
    assert.equal(json(['report','--json']).baseline,undefined);
  }
  assert.equal(confirm(json,args,1).results[0].status,'failed');
});

test('dirty files require exact revision-bound write permission',t=>{
  const {git,write,read,run,json}=fixture(t);
  git('init','-b','feature');
  write('draft.mjs','original');
  git('add','draft.mjs');
  git('commit','-m','original');
  write('draft.mjs','existing work');
  run(['init','change','--existing']);
  confirm(json,['baseline','--manual','checked']);
  run(['done','requirement']);
  run(['done','plan']);
  run(['approve']);
  const tree=json(['context','--json']);
  const info=tree.files.find(f=>f.path==='draft.mjs');
  write('.loopsail/proposal.json',JSON.stringify({revision:tree.revision,files:[{path:info.path,base:info.hash,content:'reviewed'}]}));
  const args=['apply','.loopsail/proposal.json','--scope','draft.mjs','--yes'];
  assert.match(run(args,2),/baseline allow/);
  assert.equal(read('draft.mjs'),'existing work');
  assert.equal(git('show',':draft.mjs'),'original');
  confirm(json,['baseline','allow','--scope','draft.mjs']);
  run(args);
  assert.equal(read('draft.mjs'),'reviewed');
});

test('conflicted index blocks automated writes until resolved',t=>{
  const {git,write,run,json,read,root}=fixture(t);
  git('init','-b','main');
  write('conflict.txt','base\n');
  git('add','.');
  git('commit','-m','base');
  git('switch','-c','feature');
  write('conflict.txt','feature\n');
  git('commit','-am','feature');
  git('switch','main');
  write('conflict.txt','main\n');
  git('commit','-am','main');
  run(['init','change','--existing']);
  confirm(json,['baseline','--manual','starting']);
  run(['done','goal']);
  run(['done','plan']);
  run(['approve']);
  const merge=spawnSync('git',['-c','user.name=Tester','-c','user.email=test@example.com','merge','feature'],{cwd:root});
  assert.equal(merge.status,1);
  const rescue=json(['rescue','--json'],1);
  assert.equal(rescue.inspection.git.conflictsCount,1);
  const tree=json(['context','--json']);
  write('.loopsail/p.json',JSON.stringify({revision:tree.revision,files:[{path:'other.mjs',base:null,content:'changed'}]}));
  assert.match(run(['apply','.loopsail/p.json','--scope','other.mjs','--yes'],2),/conflicts/);
  assert.match(read('conflict.txt'),/<<<<<<< HEAD/);
});

test('aggregate, incompatible and missing reports never manufacture fixes',async()=>{
  const {compare}=await import('../src/comparison.mjs');
  const before={environment:'host',commands:[{id:'one',status:'failed',tests:[{cases:[{id:'first',status:'failed'}]}]}]};
  const after={environment:'host',commands:[{id:'one',status:'passed',tests:[{passed:3,failed:0,skipped:0,total:3}]}]};
  assert.equal(compare(before,after).rows[0].cases[0].change,'gap');
  assert.match(compare(before,{...after,environment:'managed'}).rows[0].limited,/environment/);
  assert.ok(compare(before,{...after,commands:[]}).rows[0].limited);
  assert.ok(compare(before,{...after,commands:[...after.commands,...after.commands]}).rows[0].limited);
  assert.equal(compare(undefined,after).available,false);
});

test('bounded inspection measures multiple components without sharing raw text',async t=>{
  const {file,write,root}=fixture(t);
  const {snapshot,inspectProject}=await import('../src/inspection.mjs');
  const {delta}=await import('../src/baseline.mjs');
  for(let i=0;i<8;i++){
    fs.mkdirSync(file('component'+i));
    for(let j=0;j<20;j++)write('component'+i+'/file'+j+'.mjs','// local-only sample '+j);
  }
  const start=performance.now(),tree=snapshot(root);
  const info=inspectProject(root,['component1'],tree);
  const inspected=performance.now();
  assert.equal(info.components.length,8);
  assert.equal(info.impact.files.length,20);
  assert.ok(!JSON.stringify(tree).includes('local-only sample'));
  write('component1/file0.mjs','changed');
  assert.deepEqual(delta(tree,snapshot(root)).changed,['component1/file0.mjs']);
  t.diagnostic(JSON.stringify({files:tree.files.length,inspectionMs:inspected-start,
    comparisonWithScanMs:performance.now()-inspected,snapshotBytes:Buffer.byteLength(JSON.stringify(tree))}));
});

test('inspection does not invoke a configured clean filter or filesystem monitor',t=>{
  const {git,file,write,json}=fixture(t);
  git('init','-b','main');
  write('sample.txt','before\n');
  git('add','sample.txt');
  git('commit','-m','initial');
  write('helper.cjs',"require('fs').writeFileSync('called','yes');process.stdin.pipe(process.stdout)");
  git('config','filter.example.clean','node helper.cjs');
  git('config','core.fsmonitor','node helper.cjs');
  write('.gitattributes','sample.txt filter=example\n');
  write('sample.txt','after!\n');
  const g=json(['rescue','--json']).inspection.git;
  assert.equal(g.status,'available');
  assert.ok(g.unstaged.includes('sample.txt'));
  assert.ok(!fs.existsSync(file('called')));
});

test('manual-only observation and excluded paths remain separate from automated outcomes',t=>{
  const {write,json,run}=fixture(t);
  write('.env','private');
  write('orders.mjs','export const count=1');
  run(['init','manual change','--existing']);
  run(['baseline','--scope','.env','--manual','Observed'],2);
  confirm(json,['baseline','--manual','Observed']);
  run(['done','criterion']);
  run(['done','plan']);
  run(['approve']);
  run(['done','implementation']);
  run(['check','--manual','checked']);
  run(['done','reviewed']);
  run(['check','--manual','final']);
  assert.equal(json(['report','--compare','--json']).comparison.available,false);
  assert.equal(json(['gate'],1).passed,false);
  run(['verify'],1);
});
