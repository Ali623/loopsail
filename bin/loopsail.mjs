#!/usr/bin/env node
import {approveWorkflow,reproduce} from '../src/reproduction.mjs';
import {workflows,pendingBug} from '../src/policy.mjs';
import {secret} from '../src/guard.mjs';
import {existingWizard} from '../src/existing-wizard.mjs';
import {approvalGuard,comparisonReport} from '../src/baseline.mjs';
import {comparisonText} from '../src/comparison.mjs';
import {snapshot} from '../src/inspection.mjs';
import {verify} from '../src/verification.mjs';
import {preserveRegressionChecks} from '../src/workflow.mjs';
import { assessment } from '../src/evidence.mjs';
import { dashboardText } from '../src/presentation.mjs';
import { route } from '../src/assistant-router.mjs';
import { pendingPlan } from '../src/planning.mjs';
import { branchGuide } from '../src/branch.mjs';
import { welcome } from '../src/guide.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { ensure, Stop, argv, count, string, display, fingerprint } from '../src/util.mjs';
import { Store, workflowDir } from '../src/store.mjs';
import { create, record, result, answer, confirmation, guard, reopen, recheckTasks, newCycle } from '../src/workflow.mjs';
import { setup } from '../src/setup.mjs';
import { detect } from '../src/stack.mjs';
import { agreement, connect, handoff, packet, prompt, report, status } from '../src/context.mjs';
import { driver, parseResponse } from '../src/process.mjs';
import { auto, testStage } from '../src/runner.mjs';
import { allowed, routes, extended } from '../src/commands.mjs';
import { read, planningHandoff, assistantPrefix } from '../src/project.mjs';
import { demo } from '../src/demo.mjs';

const version = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url))).version;
const help = `LoopSail | A workflow for building software in any language

  loopsail assistant [action]     Inspect a guided action without executing it
  loopsail guide                  Show the first-project flowchart
  loopsail install                Choose the assistant and install project instructions
  loopsail start                  Plan in your assistant or use --questionnaire
  loopsail planning [FILE|-]     Inspect planning stage or submit structured JSON
  loopsail create ledger DIR      Runnable offline project (also queue and hours)
  loopsail run --scope src        Managed roles, Linux + Bubblewrap + configured CLI
  loopsail clean | rescue | audit Inspect the project without editing it
  loopsail init "Goal" --existing Record arrival before planning an existing project
  loopsail baseline               Preview trusted checks before plan approval
  loopsail baseline review        Inspect drift before approving changes
  loopsail baseline allow --scope FILE   Preview a write to existing dirty work
  loopsail report --compare       Compare checks and changed files with the baseline
  loopsail report --summary       Preview a shareable summary without paths or logs
  loopsail changes [--yes]       Compare or save a hash baseline. Filter with --scope
  loopsail decision "Text"       Save a project decision for future handoffs
  loopsail execution host        Preview switching a new managed feature to host checks
  loopsail reopen --task T1      Preview rechecking T1 and all later tasks
  loopsail protect              Inspect independent test changes before approval
  loopsail gate [-] [--strict]   Inspect evidence and findings. Strict requires test case IDs
  loopsail restore-stage NAME    Preview previous local snapshot. --yes selects it
  loopsail context --scope PATH   List nearby dependencies. --yes saves a private index
  loopsail context --json         Source inventory, exclusions and fingerprints
  loopsail dashboard              Write a private HTML snapshot
  loopsail deploy frontend        Preview a local staging copy. --yes writes it
  loopsail help                   Show all commands
  loopsail init "Goal"             Start in this folder, optionally with --stack and --check
  loopsail init "Goal" --pause-plan --check "npm test"
  loopsail next                    Show your role, task and next command
  loopsail prompt                  Print the work request for a coding agent
  loopsail done "Summary"          Finish brief, plan, build, repair or review
  loopsail check                   Run checks for this task or the final pass
  loopsail fix "Reason"            Request changes during review
  loopsail run --agent claude --scope src --check "node checks.mjs"
  loopsail auto --driver "cmd"    Trusted local scripts only. Direct file access
  loopsail demo DIR [--lang js]    Run an offline demo in JS, Python or C

Other actions
  configure | doctor | uninstall | preview THEME | plan | review | share
  team claim|release|worktree|list --id TASK --owner NAME
  workspace add --id NAME --path DIR [--contract TAG] | sync | alert "Text" | monitor URL
  apply FILE --scope DIR [--yes] | recover --yes | rollback --yes | unlock --yes
  benchmark | run --worker FILE --scope PATH | clean --apply --yes --scope PATH --check CMD
  detect | status | handoff | report | verify | instructions | connect TOOL
  note "Text" | answer "Text" | approve | revise "Plan feedback" | reopen
  new "Next goal" | submit [response.json] (reads stdin by default)

Options
  -C DIR                      Project directory, created if needed by init
  --workflow bug|feature|refactor   Choose on init, start, planning or new
  loopsail approve --criterion N --steps TEXT --observed TEXT --expected TEXT [--scope TEST]
  loopsail done "Design" --task TEXT --map T1=1,2 --boundary TEXT
  loopsail reproduce --revision N --check-number N --case ID [--baseline]
  --stack "any tools"         Language and framework preference
  --check "cmd arg"           Repeat for all checks. Keep accepted task checks.
  --criterion "text"          Brief criterion or review evidence "1 observation"
  --task "text"               Add a task when completing a plan, repeatable
  --pause-plan                Require manual plan confirmation at setup
  --revision N                 Require the current loopsail next --json revision
  --mode story|auto --from N   Guard an assistant step from starting revision N
  --manual "evidence"         Guided verification only, if no commands are configured
  --agent NAME                Install claude, codex, gemini, opencode, aider, copilot, generic, manual
  --focus PATH                Managed source roots, repeatable. Keep --scope for writes
  --max-bytes N                Focused source budget, up to 393216 bytes
  --source --json              Include selected source in focused context
  --refresh                    Rebuild focused context without cached hints
  --scope PATH                Repeated exact file or folder for managed writes
  --reviewer NAME              Explicit final reviewer for managed run
  --review-driver "cmd"       Use another JSON driver for review
  --max-steps N               Auto step limit per invocation (default 40)
  --max-fixes N               Auto repair limit per task (default 3)
  --timeout N                 Seconds per child process (default 300)
  --json                      Machine-readable status, next, handoff, detect or report
  --version | --help

No background service. Only run automation and check commands in trusted projects.
Exit 0 = success, 1 = blocked or failed check, 2 = invalid input or setup.`;

const str = { type: 'string' }, flag = { type: 'boolean' }, many = { type: 'string', multiple: true };
const options = {
  workflow:str,steps:str,observed:str,expected:str,case:str,'check-number':str,baseline:flag,map:many,boundary:str,
  'public-goal':str,existing:flag,managed:flag,compare:flag,summary:flag,strict:flag,focus:many,source:flag,refresh:flag,'max-bytes':str,from:str,revision:str,questionnaire:flag,team:str,kind:str,type:str,mode:str,repos:str,architecture:str,theme:str,data:str,login:str,
  hosting:str,review:str,ops:str,features:str,budget:str,scope:many,id:str,owner:str,path:str,
  contract:str,worker:str,yes:flag,apply:flag,'dry-run':flag,
  project: { ...str, short: 'C' }, help: { ...flag, short: 'h' }, version: flag,
  stack: str, check: many, criterion: many, task: many, auto: flag, 'pause-plan': flag,
  manual: str, agent: str, reviewer: str, driver: str, 'review-driver': str,
  'max-steps': str, 'max-fixes': str, timeout: str, json: flag, lang: str };
const log = message => console.log(message);
const json = value => log(JSON.stringify(value, null, 2));
function automation(opts, timeout) {
  const agent = driver(opts.driver);
  const reviewer = opts['review-driver'] ? driver(opts['review-driver']) : null;
  return { agent, reviewer, log, timeout,
    maxSteps: count(opts['max-steps'] ?? 40, 'max-steps', 1, 500),
    maxFixes: count(opts['max-fixes'] ?? 3, 'max-fixes', 0, 30) };
}

function guided(s, summary, opts) {
  ensure(summary?.trim(), 'Describe completed work, for example loopsail done "Added input validation and tests". ' +
    'For assistant-led work, ask your assistant to resume with loopsail next --json and record the actual result.');
  string(summary, 'Summary');
  ensure(!opts.criterion || ['brief','review'].includes(s.stage), 'Use --criterion for a brief or review.');
  ensure(!opts.task || s.stage === 'plan', 'Use --task only when finishing a plan.');
  ensure(!(opts.map || opts.boundary!==undefined) || (s.stage==='plan' && s.policy?.kind==='feature'),'Use --map and --boundary for feature planning.');
  if (s.stage === 'brief') return result(s, { summary, criteria: opts.criterion ?? [summary] });
  if (s.stage === 'plan') {
    const tasks = (opts.task || [s.goal]).map(title => ({ title, acceptance: title }));
    for(const map of opts.map??[]) {
      const match=/^T([1-9]\d*)=([1-9]\d*(?:,[1-9]\d*)*)$/.exec(map);
      const task=match && tasks[Number(match[1])-1];
      ensure(task && !task.criteria,'Use one --map T1=1,2 per task.');
      task.criteria=match[2].split(',').map(Number);
    }
    return result(s, { design: summary, tasks, boundary:opts.boundary });
  }
  if (s.stage === 'review') return result(s, { verdict: 'pass', summary,
    evidence:opts.criterion?.map(line => {
      const match = /^(\d+)(?:@(\d+))?\s+(.+)$/.exec(line);
      ensure(match, 'Use --criterion "1 test and observation" during review.');
      return {criterion:Number(match[1]), check:match[2] ? Number(match[2]) : undefined, detail:match[3]};
    }) });
  if (['build','fix'].includes(s.stage)) return result(s, { summary });
  throw new Stop('Use the command shown by loopsail next.');
}

function stale(s, root) {
  return ['ready','final','review'].includes(s.stage) && s.verification?.fingerprint !== fingerprint(root);
}

function setChecks(s, options) {
  if (!options.check) return;
  const fresh = options.check.map(argv);
  if (JSON.stringify(fresh) === JSON.stringify(s.checks)) return;
  ensure(!['ready','review','final'].includes(s.stage), 'Reopen this task before changing accepted checks.');
  preserveRegressionChecks(s,fresh);
  s.checks = fresh;
  record(s, 'checks-set', fresh.map(display).join(' / '));
}

async function main() {
  const { values: opts, positionals } = parseArgs({ options, allowPositionals: true });
  let [cmd, value, ...more] = positionals;
  const root = path.resolve(opts.project || '.');
  if (opts.help || cmd === 'help') return log(help);
  if (cmd === 'guide') return log(welcome);
  if (opts.version) return log(version);
  if (!cmd) {
    if (workflowDir(root)) cmd = 'next';
    else if (!process.stdin.isTTY) return log(help);
    else if (!read(root,'answers.json') && process.stdout.isTTY && await existingWizard(root)) return;
    else cmd = read(root,'install.json') || read(root,'answers.json') ? 'start' : 'install';
  }
  ensure(Object.hasOwn(allowed, cmd), 'Unknown command. Run loopsail --help.');
  for (const key of Object.keys(opts)) {
    ensure(key === 'project' || allowed[cmd].includes(key), 'Unexpected --' + key + ' for ' + cmd + '.');
  }
  ensure(opts.workflow===undefined || workflows.includes(opts.workflow),'Choose --workflow bug, feature or refactor.');
  if (Object.hasOwn(routes,cmd)) {
    ensure(more.length<=1,'Unexpected arguments.');
    if (!positionals.length && cmd==='install' && !Object.keys(opts).some(k=>k!=='project')) {
      const installed=await extended(root,cmd,value,more[0],{...opts,continueSetup:true});
      if(installed) return extended(root,'start',undefined,undefined,opts);
      return;
    }
    return extended(root,cmd,value,more[0],opts);
  }
  if ((cmd==='auto'||opts.auto) && (opts.agent||opts.reviewer)){
    throw new Stop('Use loopsail run --agent NAME --scope DIR for managed single-provider execution. Initialize the goal first.');
  }
  const inputCommands = ['assistant','init','new','done','submit','note','answer','revise','fix','demo','connect'];
  ensure(!more.length && (!value || inputCommands.includes(cmd)), 'Unexpected arguments. Quote multi-word text.');
  const timeout = count(opts.timeout ?? 300, 'timeout', 1, 3600);
  if (cmd === 'instructions') return log(agreement);
  if (cmd === 'demo') return demo(path.resolve(root, string(value, 'Demo folder')), opts.lang || 'js', log);
  if (cmd === 'init') fs.mkdirSync(root, { recursive: true });
  if (cmd === 'detect') {
    const detected = detect(root);
    if (opts.json) return json(detected);
    log('Stack: ' + (detected.stack.join(', ') || 'No recognized markers. Any language is fine.'));
    return log('Suggested checks: ' + (detected.suggestions.map(display).join(' / ') || 'Supply your own command.'));
  }
  const store = new Store(root);
  if(read(root,'transaction.json')?.active)throw new Stop('Recover the interrupted edit with loopsail recover --yes.');
  const provider=read(root,'install.json')?.provider;
  const assistant=provider && provider!=='manual';
  if(cmd==='assistant') {
    const s=store.present()?store.load():null;
    const changed=s && stale(s,root);
    const info=route(s,changed,value,assistantPrefix(root),opts.from);
    if(opts.json) return json(info);
    return log(dashboardText(info,s,branchGuide(root,{...s,stale:changed})));
  }
  function showNext(s,p) {
    const prefix=assistant && assistantPrefix(root);
    if(s.policy || s.arrival && !s.baseline)return handoff(p,store.root);
    if(prefix && !s.managed) {
      const info=route(s,p.stale,'status',prefix);
      const next=info.suggestions.slice(0,3).map(item=>item.command).join('   ');
      return handoff({...p,next},store.root);
    }
    if (assistant && pendingPlan(s) && !s.blocker && !s.managed) {
      return handoff({...p,next:planningHandoff(root,true)},store.root);
    }
    if (assistant && provider!=='aider' && s.assistantPlanning && !s.managed && !p.stale && !p.blocker) {
      const chat = s.stage==='confirm'
        ? 'Review in your assistant and reply "Approve this plan" or describe changes.'
        : 'In your assistant, say "Continue LoopSail from the saved stage using loopsail next --json."';
      return handoff({...p,next:chat+'\n  Manual option: '+p.next},store.root);
    }
    return handoff(p,store.root);
  }
  if(cmd==='next' && !store.present() && assistant && !opts.json) return log(planningHandoff(root));
  if (cmd === 'init') {
    ensure(!store.present(), 'This folder already has project data. Run loopsail next to inspect it.');
    if (!opts.auto) {
      ensure(!opts.agent && !opts.driver && !opts.reviewer && !opts['review-driver'],
        'Use --auto with a trusted --driver command. For just an instruction file, use loopsail connect TOOL after init.');
    } else automation(opts, timeout);
    ensure(!opts.existing || (value && !opts.auto),'Use init "Goal" --existing, then inspect loopsail baseline.');
    const info = await setup(root, value, opts);

    const state = create(info.goal, info.stack, info.checks, !!opts['pause-plan'],opts.workflow);
    if(opts.existing) {
      state.arrival=snapshot(root);
      state.confirm=true;
      if(assistant)state.assistantPlanning=true;
    }
    store.init(state);
    log('Started in ' + root);
    if (!opts.auto) {
      log(handoff(packet(state),store.root));
      return;
    }
    cmd = 'auto';
  }
  if (['next','handoff','status','prompt','report'].includes(cmd)) {
    const s = store.load();
    const p = packet(s, stale(s, root));
    if (cmd === 'report') {
      ensure(opts['public-goal']===undefined || opts.summary,'Use --public-goal with report --summary.');
      if(opts.compare || opts.summary) {
        const view=comparisonReport(root,s);
        if(opts.summary) {
          if(opts['public-goal']!==undefined) {
            const goal=string(opts['public-goal'],'Public goal',160);
            ensure(/^[\p{L}\p{N} ,.'!?()-]+$/u.test(goal) && !secret.test(goal) &&
              !/\b(password|secret|token|bearer|api.key)\b/i.test(goal),
              'Provide a short public description without paths, keys or configuration.');
            view.summary.goal=goal;
          }
          return json(view.summary);
        }
        if(opts.json)return json(view);
        if(view.stale)log('Source changed since the latest run. Recheck before relying on these results.');
        log(comparisonText(view.comparison));
        if(view.changes)log('Changed eligible files '+JSON.stringify(view.changes.changed)+' | Existing work involved '+JSON.stringify(view.changes.overlap));
        return;
      }
      const evidence = assessment(s,p.stale);
      if (opts.json) return json({...s, stale:p.stale, evidence});
      log(report(s,p.stale));
      if(s.baseline)log('Compare to the starting point with loopsail report --compare.');
      log('Readiness | '+evidence.readiness);
      for (const issue of evidence.issues) log(issue.reason+' '+issue.action);
      for (const c of evidence.criteria) {
        log(c.id+'. '+c.text);
        if (!c.observations.length) log('  No linked evidence');
        for (const o of c.observations) log('  '+o.task+' | '+o.detail+' | '+(o.confirmed ? o.command : 'no current test link'));
      }
      return;
    }
    if (opts.json) {
      const prefix=assistant && assistantPrefix(root);
      if(prefix && !s.policy && !s.managed && (!s.arrival || s.baseline)) {
        const {suggestions}=route(s,p.stale,'status',prefix);
        return json({...p,next:suggestions[0].command,suggestions});
      }
      return json(p);
    }
    if (cmd === 'prompt') {
      if (p.stale || p.blocker || !p.replyExample) throw new Stop('A local action is due. See loopsail next.');
      return log(prompt(p));
    }
    return log(cmd === 'status' ? status(p) : showNext(s,p));
  }

  return store.write(async s => {
    // Check under the writer lock, before any mutation or test process.
    if(opts.revision!==undefined) {
      ensure(opts.revision===String(s.history.length), ['approve','revise'].includes(cmd)
        ? 'Stale plan revision. Review loopsail next --json again and request fresh confirmation.'
        : 'Stale workflow revision. Refresh loopsail next --json before continuing.');
      if(cmd==='check' && s.checks.length) ensure(!opts.check,'Use the existing trusted checks.');
    }
    if(opts.mode!==undefined || opts.from!==undefined) {
      ensure(['story','auto'].includes(opts.mode) && opts.from!==undefined && opts.revision!==undefined,
        'Provide --mode story or auto with --from N and --revision N.');
      const info=route(s,stale(s,root),opts.mode,null,opts.from);
      ensure(!info.window.stopped,info.window.stopped);
      ensure(!opts.manual && !opts.check,'Use the configured automated checks.');
    }
    if (cmd === 'connect') {
      ensure(!['review','final','ready'].includes(s.stage), 'Connect before testing or reopen first.');
      return log('Created ' + connect(root, value).join(', '));
    }
    if (cmd === 'verify') {
      const runs = await verify(store,s,timeout,log);
      log(branchGuide(store.root,s));
      if(s.baseline)log(comparisonText(comparisonReport(root,s).comparison));
      const evidence=assessment(s,false);
      log('Command results only. Evidence: '+evidence.readiness+'. Use loopsail gate before release review.');
      for (const issue of evidence.issues) log(issue.reason+' '+issue.action);
      if (evidence.uncovered.length) log('Criteria without current test evidence: '+evidence.uncovered.join(', '));
      const prefix=assistant && assistantPrefix(root);
      return log('Verification checks passed | '+s.tasks.length+' tasks | '+runs.length+' automated checks | release readiness: '+evidence.readiness+'.\nNext: '+(prefix||'loopsail')+' report');
    }
    if(s.arrival && !s.baseline && ['auto','done','submit','approve'].includes(cmd))
      throw new Stop('Preview loopsail baseline first.');
    if(pendingPlan(s) && ['done','submit','auto'].includes(cmd)) throw new Stop('Continue in your assistant with loopsail planning.');
    if(cmd==='auto' && s.stage==='build' && pendingBug(s))throw new Stop('Run loopsail reproduce first.');
    if (cmd === 'auto') {
      ensure(!s.managed,'This cycle uses managed execution. Use loopsail run.');
      const config = automation(opts, timeout);
      if (s.stage !== 'ready' && !s.checks.length && !opts.check) {
        throw new Stop('Provide a project check, for example --check "npm test". No agent was started.');
      }
      setChecks(s, opts);
      store.save(s);
      log(branchGuide(store.root,{cycle:s.cycle}));
      await auto(store, s, config);
      log(branchGuide(store.root,s));
      return log(status(packet(s)) + '\nRun loopsail report to see the work. Nothing was deployed.');
    }
    if(s.managed&&['done','submit','check'].includes(cmd))throw new Stop('Use loopsail run to preserve managed checks and roles.');
    if (s.blocker && cmd !== 'answer') throw new Stop('Answer the pending question with loopsail answer "your decision".');
    if (['review','final','ready'].includes(s.stage) && cmd !== 'reopen') guard(s, fingerprint(store.root));
    switch (cmd) {
      case 'done': guided(s, value, opts); break;
      case 'approve': approvalGuard(root,s); approveWorkflow(root,s,opts); confirmation(s); break;
      case 'reproduce': {
        const attempt=await reproduce(store,s,opts,timeout);
        if(!attempt.manual)process.exitCode=1;
        return json(attempt);
      }
      case 'revise':
        confirmation(s, string(value, 'Feedback'));
        if (assistant && s.profile && !s.managed) s.assistantPlanning=true;
        break;
      case 'submit': {
        const reply = parseResponse(fs.readFileSync(value ? path.resolve(root, value) : 0, 'utf8'));
        ensure(!['files','patch','diff'].some(key => Object.hasOwn(reply,key)),
          'No files written. Save the complete-file proposal outside the project. Preview with loopsail apply FILE --scope PATH, then repeat with --yes and run loopsail done "Summary".');
        result(s, reply, 'external');
        break;
      }
      case 'fix':
        ensure(s.stage === 'review', 'Request changes during review.');
        result(s, { verdict: 'changes', summary: string(value, 'Reason') });
        break;
      case 'note':
        answer(s, value);
        break;
      case 'answer':
        ensure(s.blocker, 'There is no pending question. Use loopsail note for new information.');
        answer(s, value);
        break;
      case 'new':
        newCycle(s, value,opts.workflow);
        delete s.profile; delete s.planDetails; delete s.assistantPlanning;
        if(assistant && !s.managed) { s.confirm=true; s.assistantPlanning=true; }
        if (opts['pause-plan']) s.confirm = true;
        break;
      case 'reopen': {
        if (opts.task) {
          ensure(opts.task.length === 1,'Select one starting task.');
          const preview = recheckTasks(s,opts.task[0],opts);
          if (preview) return json(preview);
        } else {
          ensure(!opts.yes,'Use --yes only with --task and --revision.');
          reopen(s, 'Operator requested a fresh check and review.');
        }
        break;
      }
      case 'check': {
        setChecks(s, opts);
        if (opts.manual !== undefined) {
          ensure(!s.checks.length, 'Configured checks cannot be waived with --manual.');
          string(opts.manual, 'Manual verification');
        }
        await testStage(store.root, s, timeout, log, opts.manual);
        break;
      }
    }
    store.save(s);
    log(showNext(s,packet(s)));
    if (cmd === 'check' && (s.stage === 'fix'||s.policy?.issue)) process.exitCode = 1;
  });
}

main().catch(e => {
  console.error((e instanceof Stop ? 'Paused: ' : 'Error: ') + e.message);
  process.exitCode = e instanceof Stop ? 1 : 2;
});
