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

const approval=['approve','--criterion','1','--steps','Submit twice','--expected','One order','--observed','Two orders'];
const state=['next','--json'];
const review=['done','Reviewed','--criterion','1 duplicate rejected'];
const check=['--check','node checks.mjs'];
for(const baseline of [true,false])test('duplicate orders, restart and exact evidence, baseline='+baseline,t=>{
  const {run,json,write,read}=fixture(t);
  write('orders.mjs',code(false,true));
  const reporter=checks.replace("status:ok?'passed':'failed'","status:process.env.SKIP_DUPLICATE && id==='duplicate'?'skipped':ok?'passed':'failed'");
  if(baseline)write('checks.mjs',reporter);
  run(['init','Reject duplicate orders','--workflow','bug',...check]);
  if(baseline)confirm(json,['baseline'],1);
  run(['done','Reject duplicate submissions']);
  run(['done','Protect orders']);
  assert.equal(json(state).stage,'confirm');
  run(['approve'],2);
  run([...approval,...baseline?[]:['--scope','checks.mjs']]);
  assert.equal(json(['assistant','status','--json']).issues[0].code,'reproduction-needed');
  run(['done','skip'],1);
  run(['auto','--driver','node missing.mjs'],1);
  if(!baseline)write('checks.mjs',reporter);
  const attempt=(id='duplicate')=>['reproduce','--case',id,'--check-number','1','--revision',String(json(state).revision),...baseline?['--baseline']:[]];
  const stale=attempt();
  assert.equal(json(attempt('refund'),1).matched,false);
  run(stale,2);
  write('orders.mjs',code(true,true));
  run(attempt(),2);
  write('orders.mjs',code(false,true));
  assert.equal(json(attempt(),1).matched,true);
  assert.equal(json(state).current.fixes,0);
  write('orders.mjs',code(true,true));
  run(['done','Fixed']);
  write('checks.mjs',checks+'\n');
  run(['check'],1);
  assert.equal(json(state).issues[0].code,'definition-changed');
  write('checks.mjs',reporter);
  run(['check'],1,{SKIP_DUPLICATE:'yes'});
  assert.equal(json(state).issues[0].code,'case-required');
  run(['check']);
  run(review);
  run(['check']);
  run(['verify']);
  assert.ok(json(['gate','--strict']).passed);
  run(['new','Another change']);
  const saved=JSON.parse(read('.loopsail/workflow.json'));
  assert.equal(saved.policy,undefined);
  assert.ok(saved.archives[0].policy.reproduction.matched);
});

test('unsupported saved workflow stays inspectable and read-only',t=>{
  const {run,json,read,write}=fixture(t);
  run(['init','Report','--workflow','bug']);
  const file='.loopsail/workflow.json', s=JSON.parse(read(file));
  s.policy.version++;
  write(file,JSON.stringify(s));
  run(['done','unexpected'],1);
  assert.equal(json(state).issues[0].code,'unsupported-policy');
  assert.equal(read(file),JSON.stringify(s));
});

test('feature covers many-to-many, rejects stale mapping and defers shared criteria',t=>{
  const {run,json,write}=fixture(t);
  write('orders.mjs',code(true,true));
  write('checks.mjs',checks.replace('criteria:[1]','criteria:[1,2,3]'));
  run(['init','Orders','--workflow','feature',...check]);
  run(['done','Orders','--criterion','Place','--criterion','Refund','--criterion','Duplicate']);
  const plan=['done','Design','--task','Place','--task','Refund','--boundary','Duplicate order','--map','T1=1,3'];
  run([...plan,'--map','T2=1'],2);
  run([...plan,'--map','T2=2,3']);
  run(['revise','Consolidate']);
  run([...plan,'--map','T2=3'],2);
  run([...plan,'--map','T2=2,3']);
  assert.deepEqual(json(state).tasks.map(t=>t.criteria),[[1,3],[2,3]]);
  run(['approve']);
  run(['done','Place']);
  run(['check']);
  run([...review,'--criterion','2 bad assignment'],2);
  run(review);
  run(['done','Refund']);
  run(['check']);
  const finish=['done','Verified','--criterion','2 refunded'];
  run(finish,2);
  run([...finish,'--criterion','3 duplicate blocked']);
  run(['check']);
  run(['verify']);
  assert.ok(json(['gate','--strict']).passed);
});

test('refactor compares exact cases even when totals agree, including verification',t=>{
  const {run,json,write}=fixture(t);
  write('orders.mjs',code(true,true));
  write('checks.mjs',checks.replace("'duplicate'","process.env.REPLACE || 'duplicate'"));
  run(['init','Simplify','--workflow','refactor',...check]);
  run(['done','No change to order handling']);
  run(['done','Extract helper']);
  run(['approve'],2);
  confirm(json,['baseline']);
  run(['approve']);
  write('orders.mjs',code(true,true)+'\n');
  write('new.test.mjs','// Additional coverage');
  run(['done','Simplified']);
  run(['check'],1,{REPLACE:'other'});
  assert.equal(json(state).issues[0].code,'case-required');
  run(['check']);
  run(review);
  run(['check']);
  run(['verify'],1,{REPLACE:'other'});
  assert.equal(json(['gate'],1).passed,false);
  run(['check']);
  run(review);
  run(['check']);
  run(['verify']);
  assert.ok(json(['gate','--strict']).passed);
});

for(const kind of ['bug','feature','refactor'])test('manual '+kind+' can finish but cannot release',t=>{
  const {run,json}=fixture(t);
  run(['init','Orders','--workflow',kind]);
  run(['done','Duplicate orders']);
  run(['done','Design',...kind==='feature'?['--map','T1=1','--boundary','Double submit']:[]]);
  if(kind==='refactor')confirm(json,['baseline','--manual','Duplicate blocked']);
  run(kind==='bug'?approval:['approve']);
  if(kind==='bug')run(['reproduce','--revision',String(json(state).revision),'--manual','Two orders saved']);
  run(['done','Changed']);
  const manual=['check','--manual','Submitted twice'];
  run(manual);
  run(review);
  run(manual);
  assert.equal(json(state).stage,'ready');
  assert.equal(json(['gate'],1).passed,false);
});

test('proposals stay inside approved files, renewed reproduction requires the original source',t=>{
  const {run,json,write,read,file,git}=fixture(t);
  git('init','-b','main');
  write('orders.mjs',code(false,true));
  git('add','orders.mjs');
  git('commit','-m','Initial');
  run(['init','Orders','--workflow','bug',...check]);
  run(['done','Reject duplicate orders']);
  run(['done','Design']);
  run([...approval,'--scope','orders.mjs'],2);
  run([...approval,'--scope','independent-tests/check.mjs'],2);
  run([...approval,'--scope','checks.mjs']);
  const propose=(name,content)=>write('.loopsail/proposal.json',JSON.stringify({
    revision:json(['context','--json']).revision,files:[{path:name,content,base:null}]}));
  const apply=['apply','.loopsail/proposal.json','--scope','checks.mjs','--scope','extra.mjs','--yes'];
  propose('extra.mjs','change');
  run(apply,1);
  assert.equal(fs.existsSync(file('extra.mjs')),false);
  propose('checks.mjs',checks);
  run(apply);
  const attempt=()=>['reproduce','--case','duplicate','--check-number','1','--revision',String(json(state).revision)];
  git('switch','-c','other');
  run(attempt(),2);
  git('switch','main');
  const malformed=checks+"\nconsole.log('LOOPSAIL_TESTS invalid')";
  write('checks.mjs',malformed);
  assert.equal(json(attempt(),1).matched,false);
  write('checks.mjs',checks);
  assert.ok(json(attempt(),1).matched);
  write('orders.mjs',code(true,true));
  run(['done','Fixed']);
  write('checks.mjs',checks+"\nimport fs from 'node:fs';fs.writeFileSync('marker','ran')");
  run(['check'],1);
  assert.equal(fs.existsSync(file('marker')),false);
  run(attempt(),2);
  assert.equal(read('orders.mjs'),code(true,true));
  write('orders.mjs',code(false,true));
  write('checks.mjs',checks+'\n');
  assert.ok(json(attempt(),1).matched);
  write('orders.mjs',code(true,true));
  run(['check']);
  assert.equal(json(state).stage,'review');
});

test('assistant input cannot select policy and revisions must remap the brief',t=>{
  const {run,json,write}=fixture(t);
  const brief=json(['planning']).example;
  write('plan.json',JSON.stringify({...brief,workflow:'feature'}));
  run(['planning','plan.json'],2);
  write('plan.json',JSON.stringify(brief));
  run(['planning','plan.json','--workflow','feature']);
  const plan=json(['planning']).example;
  write('plan.json',JSON.stringify(plan));
  run(['planning','plan.json']);
  run(['revise','Add edge case']);
  const revised=json(['planning']).example;
  revised.requirements.criteria.push('Reject duplicate');
  write('plan.json',JSON.stringify(revised));
  run(['planning','plan.json'],2);
  revised.stories[0].criteria.push(3);
  write('plan.json',JSON.stringify(revised));
  run(['planning','plan.json']);
  assert.deepEqual(json(state).tasks[0].criteria,[1,2,3]);
});

test('aggregate refactor checks allow review with a release blocker',t=>{
  const {run,json,write}=fixture(t);
  write('orders.mjs',code(true,true));
  write('checks.mjs',"console.log('LOOPSAIL_TESTS "+JSON.stringify({total:1,passed:1,failed:0,skipped:0})+"')");
  run(['init','Simplify','--workflow','refactor',...check]);
  confirm(json,['baseline']);
  run(['done','Keep behavior']);
  run(['done','Design']);
  assert.equal(json(state).issues[0].code,'limited-comparison');
  run(['approve']);
  run(['done','Changed']);
  run(['check']);
  run(review);
  run(['check']);
  assert.equal(json(['gate'],1).issues[0].code,'manual-workflow');
});

test('guided, submit and driver cannot bypass pending reproduction or the repair budget',t=>{
  const {run,json,write,file}=fixture(t);
  write('orders.mjs',code(false,true));
  write('checks.mjs',checks);
  write('driver.mjs',"import fs from 'node:fs';fs.writeFileSync('marker','ran')");
  run(['init','Orders','--workflow','bug',...check]);
  run(['done','Orders']);
  run(['done','Design']);
  run(approval);
  write('.loopsail/reply.json',JSON.stringify({summary:'built',policy:{kind:'feature'}}));
  run(['submit','.loopsail/reply.json'],1);
  const auto=['auto','--driver','node driver.mjs','--max-fixes','0'];
  run(auto,1);
  const attempt=['reproduce','--case','duplicate','--check-number','1','--revision',String(json(state).revision)];
  assert.ok(json(attempt,1).matched);
  run(['done','Unsuccessful repair']);
  run(['check'],1);
  run(auto,1);
  assert.equal(json(state).stage,'fix');
  assert.equal(fs.existsSync(file('marker')),false);
});

test('required Linux isolation pauses managed work for owner reproduction',{skip:!process.env.LOOPSAIL_REQUIRE_ISOLATION},t=>{
  const {run,json,write}=fixture(t);
  write('orders.mjs',code(false,true));
  write('checks.mjs',checks);
  run(['init','Orders','--workflow','bug',...check]);
  run(['done','Orders']);
  run(['done','Design']);
  confirm(json,['baseline','--managed'],1);
  run(approval);
  const worker=path.resolve(path.dirname(cli),'../examples/managed-worker.mjs');
  run(['run','--worker',worker,'--scope','orders.mjs'],1);
  assert.equal(json(state).issues[0].code,'reproduction-needed');
  assert.ok(json(['reproduce','--revision',String(json(state).revision),'--case','duplicate','--check-number','1'],1).matched);
  assert.equal(json(state).policy.reproduction.environment,'managed');
});

test('questionnaire recommendations stay optional and the selected workflow survives restart',t=>{
  const {run,json}=fixture(t);
  const start=['start','Orders','--questionnaire','--kind','bug','--type','cli'];
  run(start);
  assert.equal(json(state).policy,undefined);
  run(['-C','fresh',...start,'--workflow','feature']);
  const plan=json(['-C','fresh',...state]);
  assert.equal(plan.policy.kind,'feature');
  assert.equal(plan.stage,'confirm');
  assert.deepEqual(plan.tasks[0].criteria,[1,2]);
});

test('unexpected success, timeout and generic exits never count as reproduction',t=>{
  const {run,json,write}=fixture(t);
  write('orders.mjs',code(true,true));
  write('checks.mjs',checks);
  write('stop.mjs','process.exit(1)');
  write('wait.mjs',checks.replace('order()', 'false')+'\nsetTimeout(()=>{},5000)');
  run(['init','Orders','--workflow','bug',...check,'--check','node stop.mjs','--check','node wait.mjs']);
  run(['done','Orders']);
  run(['done','Design']);
  run(approval);
  for(const n of [1,2,3]) {
    const attempt=['reproduce','--case','duplicate','--check-number',String(n),'--revision',String(json(state).revision),'--timeout','1'];
    assert.equal(json(attempt,1).matched,false);
  }
  assert.equal(json(state).issues[0].code,'reproduction-needed');
});
