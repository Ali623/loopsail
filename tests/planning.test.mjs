import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const cli=fileURLToPath(new URL('../bin/loopsail.mjs',import.meta.url));
function fixture(t) {
  const cwd=fs.mkdtempSync(path.join(os.tmpdir(),'loopsail planning '));
  t.after(()=>fs.rmSync(cwd,{recursive:true,force:true}));
  const file=name=>path.join(cwd,name);
  function run(args,input,expected=0) {
    const r=spawnSync(process.execPath,[cli,...args],{cwd,encoding:'utf8',input:JSON.stringify(input)});
    assert.equal(r.status,expected,r.stdout+r.stderr);
    return r.stdout+r.stderr;
  }
  const install=name=>run(['install','--agent',name,'--yes']);
  const request=()=>JSON.parse(run(['planning']));
  const submit=(data,code)=>run(['planning','-'],data,code);
  return {file,run,request,submit,install};
}

const brief={revision:0,goal:'Track expenses',summary:'Individuals track private purchases without bank sync.',
  criteria:['A saved expense survives restart','A second account cannot read it']};
const plan={stack:'Node and SQLite',architecture:'Store integer cents with an owner ID. Test account boundaries.',
  ux:'Show an empty ledger and inline amount errors.',stories:[
    {epic:'Storage',title:'Save purchases',role:'backend',acceptance:'Reject zero cents and retain valid rows after restart'},
    {epic:'Ledger',title:'List my purchases',role:'frontend',acceptance:'Another account sees an empty state'}
  ]};

test('Claude discovery, saved PRD, stories, revision and operator approval',t=>{
  const {file,run,request,submit,install}=fixture(t);
  assert.match(install('claude'),/\/loopsail start/);
  const skill=fs.readFileSync(file('.claude/skills/loopsail-start/SKILL.md'),'utf8');
  assert.match(skill,/name: loopsail-start/);
  assert.match(skill,/loopsail planning -/);
  assert.match(run(['start']),/\/loopsail start/);
  assert.match(run(['next']),/\/loopsail start/);
  assert.equal(fs.existsSync(file('.loopsail')),false);
  assert.equal(request().example.revision,0);
  assert.match(submit({...brief,checks:['node bad.js']},2),/Unexpected planning field/);
  assert.equal(fs.existsSync(file('.loopsail')),false);
  submit(brief);
  const second=request();
  assert.equal(second.stage,'plan');
  assert.equal(second.brief.summary,brief.summary);
  const draft={...plan,revision:second.example.revision};
  assert.match(submit({...draft,approve:true},2),/Unexpected/);
  assert.match(submit({...draft,stories:[]},2),/stories/);
  assert.match(submit({...draft,stories:[{...plan.stories[0],command:'bad'}]},2),/Unexpected/);
  run(['approve'],undefined,2);
  run(['done','Skip'],undefined,1);
  run(['note','Keep data local']);
  assert.match(submit(draft,2),/Stale/);
  draft.revision=request().example.revision;
  submit(draft);
  assert.equal(request().example,null);
  assert.match(run(['next']),/Storage \/ Save purchases/);
  const state=JSON.parse(run(['report','--json']));
  assert.equal(state.stage,'confirm');
  assert.deepEqual(state.checks,[]);
  assert.deepEqual(state.tasks[1].depends,['T1']);
  assert.equal(state.planDetails.ux,plan.ux);
  run(['revise','Include keyboard navigation']);
  const revised=request();
  assert.match(revised.feedback.message,/keyboard/);
  assert.equal(revised.previous.stories.length,2);
  submit({...plan,revision:revised.example.revision,ux:'Full keyboard navigation',
    requirements:{summary:'Keyboard accessible purchases',criteria:['Use Tab to reach every input']}});
  assert.equal(JSON.parse(run(['plan'])).brief.summary,'Keyboard accessible purchases');
  assert.match(run(['next']),/Full keyboard navigation/);
  run(['approve']);
  assert.equal(request().stage,'build');
  assert.match(submit({...plan,revision:JSON.parse(run(['report','--json'])).history.length},2),/paused/);
});

test('Claude to Codex switch cleans owned skills, respects edited files and keeps trusted checks',t=>{
  const {file,run,install,request,submit}=fixture(t);
  install('claude');
  assert.match(run(['configure','--agent','codex','--yes']),/\$loopsail start/);
  assert.equal(fs.existsSync(file('.claude/skills/loopsail-start/SKILL.md')),false);
  const skill=file('.agents/skills/loopsail-start/SKILL.md');
  assert.match(fs.readFileSync(skill,'utf8'),/name: loopsail-start/);
  assert.doesNotMatch(run(['start',brief.goal,'--check','node checks.mjs']),/--questionnaire/);
  assert.equal(request().stage,'brief');
  submit({...brief,revision:request().example.revision});
  submit({...plan,revision:request().example.revision});
  assert.deepEqual(JSON.parse(run(['next','--json'])).checks,[['node','checks.mjs']]);
  fs.writeFileSync(skill,'human edits');
  run(['uninstall','--yes']);
  assert.equal(fs.readFileSync(skill,'utf8'),'human edits');
});

test('instruction-only clients and collisions get a usable handoff and an offline option',t=>{
  const {file,run,install}=fixture(t);
  assert.match(install('generic'),/start LoopSail planning/);
  fs.writeFileSync(file('CLAUDE.md'),'custom rules');
  const dir=file('.claude/skills/loopsail');
  fs.mkdirSync(dir,{recursive:true});
  fs.writeFileSync(path.join(dir,'SKILL.md'),'custom skill');
  assert.match(install('claude'),/loopsail instructions/);
  assert.equal(fs.readFileSync(file('CLAUDE.md'),'utf8'),'custom rules');
  assert.equal(fs.readFileSync(path.join(dir,'SKILL.md'),'utf8'),'custom skill');
  assert.match(run(['start','Read CSV','--questionnaire']),/loopsail approve/);
});

test('a questionnaire awaiting approval can be revised inside the assistant and resumed from a file',t=>{
  const {run,install,file,request,submit}=fixture(t);
  run(['start','Create ledger pocket','--type','web','--check','node checks.mjs']);
  install('claude');
  assert.equal(request().stage,'confirm');
  run(['revise','Plan household spending and account separation']);
  const rev=request().example.revision;
  const draft={...plan,revision:rev,requirements:{summary:brief.summary,criteria:brief.criteria}};
  assert.match(submit({...draft,stories:[plan.stories[0],plan.stories[0]]},2),/distinct/);
  assert.equal(request().example.revision,rev);
  fs.writeFileSync(file('revised.json'),JSON.stringify(draft));
  run(['planning','revised.json']);
  const approved=JSON.parse(run(['next','--json']));
  assert.equal(approved.stage,'confirm');
  assert.equal(approved.brief.summary,brief.summary);
  assert.deepEqual(approved.checks,[['node','checks.mjs']]);
  assert.equal(approved.tasks[0].title,'Storage / Save purchases');
  assert.equal(approved.profile,undefined);
});

test('native planning survives a new cycle without reusing the last design',t=>{
  const {run,install,request,submit}=fixture(t);
  install('codex');
  submit(brief);
  submit({...plan,stories:[plan.stories[0]],revision:request().example.revision});
  run(['approve']);
  run(['done','Implemented']);
  run(['check','--manual','Observed stored purchase']);
  run(['done','Reviewed']);
  run(['check','--manual','Repeated the test']);
  run(['new','Export purchases']);
  const pending=request();
  assert.equal(pending.stage,'brief');
  assert.equal(pending.goal,'Export purchases');
  assert.equal(pending.previous,null);
  assert.match(run(['next']),/\$loopsail start/);
});

const integrations = [
  ['gemini','.gemini/commands/loopsail-start.toml','/loopsail start'],
  ['opencode','.opencode/commands/loopsail-start.md','/loopsail start'],
  ['copilot','.github/skills/loopsail-start/SKILL.md','/loopsail start'],
  ['aider','.aider.loopsail-start','/load .aider.loopsail-start']
];

for (const [provider,entry,invoke] of integrations) {
  test(provider+' installs a planning shortcut and preserves user edits',t=>{
    const {file,run,install}=fixture(t);
    const target=file(provider==='aider'?entry:entry.replace('loopsail-start','loopsail'));
    run(['install','--agent',provider,'--dry-run']);
    assert.equal(fs.existsSync(target),false);
    assert.ok(install(provider).includes('In the assistant, enter '+invoke));
    const body=fs.readFileSync(target,'utf8');
    if(provider==='aider') assert.match(body,/Only the operator runs loopsail approve/);
    else assert.match(body,/loopsail approve --revision N/);
    if(provider==='gemini') {
      const promptLine=body.match(/(?:^|\r?\n)prompt = (.*)/); assert.ok(promptLine); const prompt=JSON.parse(promptLine[1]);
      assert.match(prompt,/loopsail planning -/);
      assert.doesNotMatch(prompt,/!\{|@\{|\{\{args\}\}/);
    } else if(provider==='aider') {
      const lines=body.trim().split(/\r?\n/);
      assert.equal(lines.length,2);
      assert.equal(lines[0],'/chat-mode ask');
      assert.match(lines[1],/^\/ask .*Never run shell commands/);
    } else {
      assert.match(body,/^---\r?\n[\s\S]*description: .+\r?\n---\r?\n/);
      if(provider==='copilot') assert.match(body,/name: loopsail\r?\n/);
      assert.doesNotMatch(body,/allowed-tools:|!\x60/);
    }
    assert.ok(run(['start']).includes(invoke));
    fs.writeFileSync(target,'My own instructions');
    const fallback=install(provider);
    assert.doesNotMatch(fallback,/In the assistant, enter/);
    assert.match(fallback,/start LoopSail planning/);
    run(['uninstall','--yes']);
    assert.equal(fs.readFileSync(target,'utf8'),'My own instructions');
  });
}

test('changing assistants removes only owned shortcuts and resumes the brief', t=>{
  const {file,run,install,submit,request}=fixture(t);
  install('gemini');
  submit(brief);
  for (const [i,[provider,entry,invoke]] of integrations.entries()) {
    run(['configure','--agent',provider,'--yes']);
    if(i) assert.equal(fs.existsSync(file(integrations[i-1][1])),false);
    assert.ok(fs.existsSync(file(entry)));
    assert.ok(run(['next']).includes(provider==='aider'?invoke:'/loopsail plan'));
  }
  run(['uninstall','--yes']);
  assert.equal(fs.existsSync(file('.aider.loopsail-start')),false);
  assert.equal(request().brief.summary,brief.summary);
});

test('assistant resumes a reviewed revision, repairs a failed test and verifies the result', t=>{
  const {run,install,file,submit,request}=fixture(t);
  install('codex');
  const next=()=>JSON.parse(run(['next','--json']));
  const skill=fs.readFileSync(file('.agents/skills/loopsail-start/SKILL.md'),'utf8');
  assert.match(skill,/Wait for explicit approval/);
  assert.match(skill,/loopsail done .*yourself/);
  assert.match(skill,/loopsail verify/);
  submit(brief);
  submit({...plan,stories:[plan.stories[0]],revision:request().example.revision});
  const old=String(next().revision);
  assert.match(run(['next']),/\$loopsail approve/);
  run(['note','Recheck offline storage']);
  for(const action of [['approve'],['revise','other']]){
    assert.match(run([...action,'--revision',old],undefined,2),/Stale plan/);
    assert.equal(next().stage,'confirm');
  }
  assert.match(run(['approve','--revision',String(next().revision)]),/\$loopsail build/);
  run(['configure','--agent','codex','--yes']);
  assert.match(run(['done'],undefined,2),/Describe completed work/);
  assert.equal(next().stage,'build');
  fs.writeFileSync(file('value.mjs'),'export default 0');
  fs.writeFileSync(file('checks.mjs'),"import value from './value.mjs'; if(value!==1) process.exit(1);");
  run(['done','Added value and test']);
  run(['check','--check','node checks.mjs'],undefined,1);
  assert.equal(next().stage,'fix');
  fs.writeFileSync(file('value.mjs'),'export default 1');
  run(['done','Corrected value']);
  run(['check']);
  assert.equal(next().stage,'review');
  run(['done','Reviewed test and corrected value']);
  run(['check']);
  assert.equal(next().stage,'ready');
  assert.match(run(['verify']),/Verification checks passed/);
});

test('assistant dashboard uses installed commands and never advances the project',t=>{
  const {run,install,submit,request}=fixture(t);
  install('claude');
  assert.match(run(['assistant']),/Recommended  \/loopsail start/);
  assert.match(run(['assistant','build'],undefined,2),/Try \/loopsail start/);
  submit(brief);
  assert.match(run(['next']),/\/loopsail plan/);
  submit({...plan,revision:request().example.revision});
  const before=run(['report','--json']);
  assert.match(run(['assistant','help']),/\/loopsail revise/);
  assert.match(run(['assistant','next']),/0\/2/);
  assert.match(run(['assistant','build'],undefined,2),/Try \/loopsail approve/);
  assert.equal(run(['report','--json']),before);
  install('codex');
  assert.equal(JSON.parse(run(['next','--json'])).next,'$loopsail approve');
  run(['approve']);
  assert.match(run(['assistant']),/Current story 1[\s\S]*\$loopsail build/);
});

test('locked assistant writes reject stale work and prevent story spillover', t=>{
  const {run,install,submit,request,file}=fixture(t);
  install('codex');
  run(['start',brief.goal,'--check','node checks.mjs']);
  submit({...brief,revision:request().example.revision});
  submit({...plan,revision:request().example.revision});
  run(['approve']);
  const state=()=>JSON.parse(run(['next','--json']));
  const rev=()=>String(state().revision);
  const from=rev();
  const mode=['--mode','story','--from',from];
  const step=(...args)=>run([...args,...mode,'--revision',rev()]);
  fs.writeFileSync(file('checks.mjs'),'console.log("checked")');
  step('done','Implemented storage');
  assert.match(run(['check','--revision',from],undefined,2),/Stale workflow/);
  assert.match(run(['check','--check','node missing.mjs','--revision',rev()],undefined,2),/trusted checks/);
  assert.equal(state().stage,'check');
  step('check');
  step('done','Reviewed storage');
  assert.equal(state().taskNumber,2);
  assert.match(run(['done','Skip second story',...mode,'--revision',rev()],undefined,2),/Story reviewed/);
  assert.equal(state().stage,'build');
  const batch=['--mode','auto','--from',rev()];
  for(const args of [['done','Implemented listing'],['check'],['done','Reviewed listing'],['check']]){
    run([...args,...batch,'--revision',rev()]);
  }
  assert.equal(state().stage,'ready');
  assert.match(run(['verify','--revision',from],undefined,2),/Stale workflow/);
  assert.match(run(['verify','--revision',rev()]),/Verification checks passed/);
});
