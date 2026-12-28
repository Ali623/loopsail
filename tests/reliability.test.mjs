import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {fileURLToPath} from 'node:url';

const cli = process.env.LOOPSAIL_TEST_CLI || fileURLToPath(new URL('../bin/loopsail.mjs',import.meta.url));
function fixture(t) {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(),'loopsail-recheck-'));
  t.after(()=>fs.rmSync(cwd,{recursive:true,force:true}));
  const env = {...process.env};
  delete env.NODE_TEST_CONTEXT;
  const file = name => path.join(cwd,name);
  const write = (name,data)=>fs.writeFileSync(file(name),data);
  const read = name=>fs.readFileSync(file(name),'utf8');
  function run(args,status=0) {
    const p = spawnSync(process.execPath,[cli,...args],{cwd,env,encoding:'utf8',timeout:30000});
    assert.equal(p.status,status,args.join(' ')+'\n'+p.stderr+p.stdout);
    return status === 2 ? p.stderr : p.stdout;
  }
  const json = (args,status)=>JSON.parse(run(args,status));
  const report = ()=>json(['report','--json']);
  function setup(manual=false) {
    run(['init','Math','--stack','JS',...(manual ? [] : ['--check','node --test'])]);
    run(['done','Math','--criterion','sum','--criterion','difference']);
    run(['done','Plan','--task','sum','--task','difference']);
    write('math.mjs','export const sum=(a,b)=>a+b, diff=(a,b)=>a-b;');
  }
  function review(id) {
    run(['done','reviewed','--criterion',id+' checked']);
  }
  return {file,read,write,run,json,report,setup,review};
}

const header = "import {sum,diff} from './math.mjs';import test from 'node:test';import assert from 'node:assert/strict';\n";
const sum = "test('sum',()=>assert.equal(sum(1,2),3));\n";
const diff = "test('difference',()=>assert.equal(diff(3,2),1));\n";

test('manual recovery previews the suffix, persists progress, repairs and passes from a new process',t=>{
  const {setup,write,read,run,json,report,review}=fixture(t);
  setup(true);
  write('math.test.mjs',header+sum+diff);
  for (const id of [1,2]) {
    run(['done','built']);
    run(['check','--manual','Observed output']);
    review(id);
  }
  run(['check','--manual','Both observed']);
  const before=report();
  assert.equal(before.evidence.readiness,'manual-only');
  const menu=json(['assistant','--json']);
  assert.equal(menu.recommended,'report');
  assert.deepEqual(menu.issues,before.evidence.issues);
  assert.deepEqual(json(['gate'],1).issues,menu.issues);
  run(['dashboard']);
  assert.match(read('.loopsail-kit/report.html'),/T1 lacks automated review checks/);
  const preview=json(['reopen','--task','T1']);
  assert.deepEqual(preview.tasks.map(t=>t.id),['T1','T2']);
  run(['reopen','--task','T3'],2);
  run(['reopen','--task','T1','--yes','--revision','0'],2);
  assert.deepEqual(report(),before);
  run(preview.confirm.split(' ').slice(1));
  assert.equal(report().history.filter(e=>e.type==='review-superseded').length,2);
  run(['check','--check','node --test']);
  review(1);
  assert.equal(report().stage,'check');
  write('math.mjs','export const sum=(a,b)=>a+b, diff=(a,b)=>a+b;');
  run(['check'],1);
  assert.equal(report().stage,'fix');
  write('math.mjs','export const sum=(a,b)=>a+b, diff=(a,b)=>a-b;');
  run(['done','repaired']);
  run(['check']);
  review(2);
  run(['check']);
  run(['verify']);
  assert.equal(json(['gate']).passed,true);
  assert.equal(Object.keys(report().testManifests).length,1);
  run(json(['reopen','--task','T2']).confirm.split(' ').slice(1));
  assert.equal(report().tasks[0].done,true);
  assert.equal(report().tasks[1].fixes,1);
});

test('same command and count cannot hide a replaced test, but additions preserve coverage',t=>{
  const {setup,write,run,json,review,report}=fixture(t);
  setup();
  write('math.test.mjs',header+sum);
  run(['done','sum']);
  run(['check']);
  review(1);
  write('math.test.mjs',header+diff);
  run(['done','difference']);
  run(['check']);
  review(2);
  run(['check']);
  run(['verify']);
  const blocked=json(['gate'],1);
  assert.equal(blocked.issues[0].task,'T1');
  assert.deepEqual(blocked.issues[0].paths,['math.test.mjs']);
  assert.deepEqual(blocked.uncovered,[1]);
  write('math.test.mjs',header+sum);
  write('difference.test.mjs',header+diff);
  run(['reopen']);
  run(['check']);
  review(2);
  run(['check']);
  run(['verify']);
  assert.equal(json(['gate']).passed,true);
  assert.equal(report().evidence.readiness,'reviewed-with-evidence');
  assert.ok(json(['gate','--strict'],1).issues.some(i=>i.code==='cases-required'));
});

test('inherited managed checks stay confined, including legacy state and maintenance commands',t=>{
  const {run,json,report,read,write,file}=fixture(t);
  const check='node marker.mjs';
  run(['init','old','--check',check]);
  write('marker.mjs',"import fs from 'node:fs';fs.writeFileSync('marker','ran')");
  const key='.loopsail/workflow.json';
  const state=JSON.parse(read(key));
  state.archives=[{managed:true,checks:state.checks}];
  state.cycle=2;
  write(key,JSON.stringify(state));
  assert.equal(report().managed,true);
  for (const args of [['rescue','--check',check],['clean','--apply','--yes','--check',check],
    ['auto','--driver',check],['execution','host','--yes','--revision','0']]) run(args,2);
  run(['check'],1);
  assert.ok(!fs.existsSync(file('marker')));
  const preview=json(['execution','host']);
  assert.deepEqual(preview.discardedChecks,state.checks);
  run(preview.confirm.split(' ').slice(1));
  assert.deepEqual(report().checks,[]);
  assert.ok(!report().managed);
});

test('required Linux isolation runs a packed worker across two features',{skip:!process.env.LOOPSAIL_REQUIRE_ISOLATION},t=>{
  const {run,report,file,write}=fixture(t);
  const worker=path.resolve(path.dirname(cli),'../examples/managed-worker.mjs');
  const args=['run','--worker',worker,'--scope','double.mjs','--scope','checks.mjs'];
  run(['init','Double','--check','node checks.mjs','--check','node marker.mjs']);
  write('marker.mjs',"import fs from 'node:fs';fs.writeFileSync('marker','ran')");
  for (const cycle of [1,2]) {
    if (cycle===2) run(['new','Check zero']);
    run(args,1);
    assert.equal(report().stage,'confirm');
    run(['approve']);
    run(args);
    run(['verify']);
    assert.ok(!fs.existsSync(file('marker')));
    assert.equal(report().managed,true);
    assert.equal(report().cycle,cycle);
  }
});

test('strict gate checks runner case identity even when the file and count stay unchanged',t=>{
  const {run,json,write,file}=fixture(t);
  const reporter=path.resolve(path.dirname(cli),'../examples/node-reporter.mjs');
  fs.copyFileSync(reporter,file('reporter.mjs'));
  write('math.mjs','export const sum=(a,b)=>a+b;');
  write('math.test.mjs',[
    "import {sum} from './math.mjs';import assert from 'node:assert/strict';",
    "import test from 'node:test';import fs from 'node:fs';",
    "test(fs.existsSync('build/alternate')?'R1 different':'R1 sum',()=>assert.equal(sum(2,1),3));"
  ].join('\n'));
  run(['init','Math','--check','node --test --test-reporter=./reporter.mjs']);
  run(['done','Requirement','--criterion','adds values']);
  run(['done','Design']);
  run(['done','Built']);
  run(['check']);
  run(['done','Reviewed','--criterion','1 sum worked']);
  // Change runtime selection independently of the source tree.
  fs.mkdirSync(file('build'));
  run(['check']);
  assert.ok(json(['gate','--strict']).passed);
  write('build/alternate','yes');
  run(['verify']);
  assert.ok(json(['gate']).passed);
  const result=json(['gate','--strict'],1);
  assert.deepEqual(result.issues.find(i=>i.code==='cases-missing').cases,['sum']);
});
