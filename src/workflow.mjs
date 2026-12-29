import {select,beforeWork,proofIssue,featurePlan,reviewCriteria} from './policy.mjs';
import {outcome,environment} from './comparison.mjs';
import {observation} from './evidence.mjs';
import { ensure, string, Stop, argv } from './util.mjs';

export const stages = {
  brief: {
    role: 'Product owner',
    instruction: 'Turn the goal into a small, testable outcome. Identify the user and essential constraints. ' +
      'Give concrete acceptance criteria. Use existing conventions. Ask only if a missing decision prevents safe progress.',
    example: { summary: 'Who needs what and why', criteria: ['An observable result'] },
    manual: 'loopsail done "Describe the expected behavior" --criterion "A measurable user outcome"',
  },
  plan: {
    role: 'Planner',
    instruction: 'Inspect the existing project. Choose the simplest design that fits the request. ' +
      'Split the work into small ordered tasks. Each task must leave the project testable. ' +
      'Include implementation and tests. Use one task for small changes. Preserve unrelated work.',
    example: { design: 'Approach, key files and trade-offs', tasks: [{ title: 'A small change', acceptance: 'What must work' }] },
    manual: 'loopsail done "How to implement it" --task "First change" --task "Second change"',
  },
  confirm: {
    role: 'Project owner',
    instruction: 'Check the scope, criteria and tasks. Confirm the plan or request a revision.',
    manual: 'loopsail approve   or   loopsail revise "What needs to change"',
  },
  build: {
    role: 'Developer',
    instruction: 'Implement only the current task in the working directory. Write or update meaningful tests. ' +
      'Use the requested language or existing project conventions. Preserve behavior from previous tasks. ' +
      'Leave the changes in the working tree for the runner to check.',
    example: { summary: 'Files changed, behavior added, tests added' },
    manual: 'Make the change and add tests, then run loopsail done "What changed"',
  },
  check: {
    role: 'Test runner',
    instruction: 'Run the configured project checks against the working tree.',
    manual: 'loopsail check   or   loopsail check --manual "What you verified and how"',
  },
  review: {
    role: 'Reviewer',
    instruction: 'Read the actual implementation and tests. Review the current task against its acceptance criteria ' +
      'and earlier work. Look for regressions and missing edge cases. Do not edit files. ' +
      'Return verdict "changes" with a concrete fix if anything blocks acceptance. Otherwise return "pass" with evidence. Include evidence as an array of {criterion: 1, detail: "test and observation"} for brief criteria demonstrated, numbered from 1. When several test commands pass, include check (1-based command number).',
    example: { verdict: 'pass', summary: 'Evidence or precise requested changes' },
    manual: 'loopsail done "Why it passes" --criterion "1 test and observation"   or   loopsail fix "What is still wrong"',
  },
  fix: {
    role: 'Developer',
    instruction: 'Investigate the last failed check or review. Fix the cause in the working tree. ' +
      'Add a regression test where applicable. Keep the agreed requirements and verification commands intact.',
    example: { summary: 'Cause, changes and regression coverage' },
    manual: 'Repair the issue, then run loopsail done "What was fixed"',
  },
  final: {
    role: 'Test runner',
    instruction: 'Run the entire configured check suite once more after all tasks pass review.',
    manual: 'loopsail check   or   loopsail check --manual "Describe your final acceptance test"',
  },
  ready: {
    role: 'Maintainer',
    instruction: 'Inspect the delivery report. The runner has stopped. Nothing has been published.',
    manual: 'loopsail report   or   loopsail new "Next feature"',
  },
};

function list(value, label, max) {
  ensure(Array.isArray(value) && value.length && value.length <= max, 'Provide 1 to ' + max + ' ' + label + '.');
  return value;
}

export function record(s, type, text, data = {}) {
  s.history.push({ seq: s.history.length + 1, at: new Date().toISOString(), cycle: s.cycle,
    stage: s.stage, task: s.tasks[s.index] ? s.index + 1 : null, type, text, ...data });
}

export function create(goal, stack, checks, confirm = false, workflow) {
  const s = {
    version: 2, goal: string(goal, 'Goal'), stack: string(stack, 'Stack', 500),
    checks: checks.map(argv), confirm, stage: 'brief', cycle: 1, index: 0,
    brief: null, design: null, tasks: [], feedback: null, verification: null,
    blocker: null, notes: [], history: [], archives: [],
  };
  select(s,workflow);
  record(s, 'started', s.goal);
  return s;
}

export function validate(s) {
  ensure(s?.version === 2 && Object.hasOwn(stages, s.stage), 'This project has an unsupported workflow format or stage.');
  string(s.goal, 'Goal');
  ensure(Array.isArray(s.checks) && Array.isArray(s.history) && Array.isArray(s.tasks) &&
    Array.isArray(s.notes) && Number.isInteger(s.index) && s.index >= 0, 'Invalid project state.');
  ensure(s.checks.every(c => Array.isArray(c) && argv(c)), 'Malformed check list.');
  if (!['brief','plan'].includes(s.stage)) ensure(s.tasks[s.index], 'Missing current task.');
  return s;
}

export function newCycle(s, goal, workflow) {
  ensure(s.stage === 'ready', 'Finish the current goal before starting another.');
  const next = create(goal, s.stack, s.checks, s.policy?.previousConfirm??s.confirm, workflow);
  const { history, archives, ...snapshot } = s;
  delete s.policy;
  Object.assign(s, next, { history, archives: [...archives, snapshot], cycle: s.cycle + 1 });
  for(const key of ['arrival','baseline','latest','writeReview','writeGrants']) delete s[key];
  delete s.testManifests;
  delete s.reviewProvider;
  record(s, 'started', s.goal);
}

export const taskRoles = ['designer','frontend','backend','developer','qa','operations'];

export function dependencies(ids, index) {
  if (ids === undefined) return index ? ['T'+index] : [];
  ensure(Array.isArray(ids) && ids.length <= index && new Set(ids).size === ids.length &&
    ids.every(id => typeof id === 'string' && /^T[1-9]\d*$/.test(id) && Number(id.slice(1)) <= index),
    'List distinct earlier task IDs in depends. Put prerequisites before dependent tasks.');
  return [...ids];
}

export function parseBrief(response) {
  const criteria = list(response.criteria, 'criteria', 30).map(c => string(c, 'Criterion', 1200));
  ensure(new Set(criteria.map(c => c.toLowerCase().replace(/\s+/g,' '))).size === criteria.length,
    'Combine duplicate criteria or describe distinct outcomes.');
  return {summary:string(response.summary, 'Summary'), criteria};
}

export function result(s, response, actor = 'operator') {
  ensure(!s.blocker, 'Use loopsail answer before continuing.');
  ensure(response && typeof response === 'object' && !Array.isArray(response), 'Expected a JSON object.');
  ensure(stages[s.stage].example, 'This stage requires a dedicated command. See loopsail next.');
  if (Object.hasOwn(response, 'blocked')) {
    s.blocker = string(response.blocked, 'Question');
    record(s, 'blocked', s.blocker, { actor });
    return;
  }
  if(['build','fix','review'].includes(s.stage))beforeWork(s);
  const task = s.tasks[s.index];
  switch (s.stage) {
    case 'brief': {
      s.brief = parseBrief(response);
      record(s, 'brief', s.brief.summary, { actor, criteria: s.brief.criteria });
      s.stage = 'plan';
      return;
    }
    case 'plan': {
      const tasks = list(response.tasks, 'tasks', 50).map((t,i) => ({
        id: 'T'+(i+1), depends: dependencies(t?.depends,i),
        role: taskRoles.includes(t?.role) ? t.role : 'developer',
        title: string(t?.title, 'Task title', 500), acceptance: string(t?.acceptance, 'Task acceptance', 2000),
        fixes: 0, done: false, work: '', review: '',
      }));
      const design=string(response.design,'Design');
      featurePlan(s,tasks,response);
      s.design=design;
      s.tasks = tasks;
      record(s, 'planned', s.design, { actor, tasks: tasks.map(t => t.title) });
      s.stage = s.confirm ? 'confirm' : 'build';
      s.feedback = null;
      return;
    }
    case 'build':
    case 'fix': {
      task.work = string(response.summary, 'Change summary');
      if (s.stage === 'fix') task.fixes++;
      record(s, s.stage === 'fix' ? 'fixed' : 'built', task.work, { actor });
      s.verification = null;
      s.stage = 'check';
      return;
    }
    case 'review': {
      ensure(['pass', 'changes'].includes(response.verdict), 'Review verdict must be pass or changes.');
      const summary = string(response.summary, 'Review');
      if (response.verdict === 'changes') return fail(s, 'review', summary, { actor });
      const evidence = response.evidence ?? [];
      ensure(Array.isArray(evidence) && evidence.length <= s.brief.criteria.length, 'Expected one evidence entry per covered criterion.');
      const seen = new Set();
      const observations = evidence.map(entry => {
        const id = entry?.criterion;
        ensure(Number.isInteger(id) && id > 0 && id <= s.brief.criteria.length && !seen.has(id),
          'Use unique criterion numbers from the brief, starting at 1.');
        seen.add(id);
        return {criterion:id, detail:string(entry.detail,'Evidence',2000),
          ...observation(s.verification,id,entry.check)};
      });
      reviewCriteria(s,seen);
      task.evidence=observations;
      task.testManifest = s.verification?.manifest;
      task.reviewChecks = s.verification?.results.map(r => r.command) ?? [];
      record(s, 'accepted', summary, { actor });
      task.review = summary;
      task.done = true;
      s.feedback = null;
      if (s.index + 1 < s.tasks.length) {
        s.index++;
        s.verification = null;
        s.stage = s.rechecking ? 'check' : 'build';
      } else {
        delete s.rechecking;
        s.stage = 'final';
      }
      return;
    }
  }
}

export function fail(s, kind, message, metadata = {}) {
  s.feedback = { kind, message };
  record(s, kind + '-failed', message, metadata);
  s.tasks[s.index].done = false;
  s.verification = null;
  s.stage = 'fix';
}

export function checked(s, results, fingerprint, manual = null, manifest) {
  beforeWork(s);
  if(s.policy)delete s.policy.issue;
  ensure(['check','final'].includes(s.stage), 'A check is not due. Run loopsail next.');
  if(s.baseline)s.latest={revision:fingerprint,...outcome(s.checks,results,manual?'manual':environment(s))};
  const failed = results.find(r => !r.passed);
  if (failed?.missingExecutable || failed?.unsupportedLauncher) {
    const executable=failed.argv?.[0] ?? failed.command;
    const issue=failed.unsupportedLauncher
      ? {reason:'Windows batch launcher cannot be run without a shell: '+executable+'.',action:'Use the underlying native executable or interpreter, or explicitly configure a trusted shell command, then rerun verification.'}
      : {reason:'Required check program is unavailable: '+executable+'.',action:'Install it or revise the trusted check, then approve and rerun verification.'};
    s.policy ??= {};
    s.policy.issue=issue;
    record(s,'workflow-paused',issue.reason,{issue});
    return;
  }
  if (failed) {
    const message = failed.command + ' failed (' + failed.reason + ').\n' + failed.output;
    return fail(s, 'check', message, { results });
  }
  ensure(results.length || manual, 'No checks were executed.');
  const issue=proofIssue(s,results,manifest);
  if(issue) {
    s.policy.issue=issue;
    record(s,'workflow-paused',issue.reason,{issue});
    return;
  }
  s.verification = { fingerprint, manual, results, manifest };
  record(s, manual ? 'manual-check' : 'checks-passed', manual || results.length + ' checks passed.', { results });
  s.feedback = null;
  s.stage = s.stage === 'final' ? 'ready' : 'review';
  if (s.stage === 'ready') record(s, 'ready', s.goal);
}

export function answer(s, text) {
  const message = string(text, 'Note');
  s.notes.push({ question: s.blocker, message });
  record(s, s.blocker ? 'answered' : 'note', message);
  s.blocker = null;
}

export function confirmation(s, feedback) {
  ensure(s.stage === 'confirm', 'No plan confirmation pending.');
  if (feedback !== undefined) {
    s.feedback = { kind: 'plan', message: string(feedback, 'Revision') };
    record(s, 'plan-revision', feedback, s.policy?{previous:{tasks:s.tasks,policy:{...s.policy}}}:{});
    if(s.policy){delete s.policy.boundary;s.tasks=[];delete s.planDetails;}
    s.stage = 'plan';
  } else {
    ensure(!s.policy || s.policy.approved,'Review workflow evidence before approving.');
    record(s, 'approved', 'The operator confirmed the plan.');
    s.stage = 'build';
  }
}

export function recheckTasks(s, id, options) {
  ensure(s.stage === 'ready', 'Targeted rechecking requires a completed cycle.');
  const index = s.tasks.findIndex(task => task.id === id);
  ensure(index >= 0, 'Unknown task. Inspect loopsail report.');
  const revision = s.history.length;
  const affected = s.tasks.slice(index);
  if (!options.yes) return {
    revision, tasks:affected.map(t => ({id:t.id,title:t.title})),
    confirm:'loopsail reopen --task '+id+' --yes --revision '+revision
  };
  ensure(options.revision === String(revision), 'Preview the affected tasks with loopsail reopen --task '+id+' first.');
  s.index = index;
  s.rechecking = true;
  reopen(s, 'Owner requested renewed checks and review from '+id+'.');
  for (const task of affected.slice(1)) clearReview(s,task);
}

function clearReview(s,task) {
  if (task.review || task.reviewChecks || task.evidence) {
    const {id,review,reviewChecks,evidence,testManifest} = task;
    record(s,'review-superseded','Previous review for '+id,{task:Number(id.slice(1)),id,review,reviewChecks,evidence,testManifest});
  }
  task.done = false;
  task.review = '';
  delete task.reviewChecks;
  delete task.evidence;
  delete task.testManifest;
}

export function reopen(s, why) {
  ensure(['ready', 'final', 'review'].includes(s.stage), 'Reopen an accepted or tested change.');
  record(s, 'reopened', string(why, 'Reason'));
  clearReview(s,s.tasks[s.index]);
  s.verification = null;
  s.blocker = null;
  s.stage = 'check';
}

export function guard(s, currentFingerprint) {
  if (['review','final','ready'].includes(s.stage) && s.verification?.fingerprint !== currentFingerprint) {
    throw new Stop('Files changed since the last check. Run loopsail reopen, then check and review again.');
  }
}

export function preserveRegressionChecks(s, next) {
  ensure(!s.policy?.approved || JSON.stringify(next)===JSON.stringify(s.checks),"Keep the approved workflow commands.");
  if (!s.baseline && !s.tasks.some(t => t.done) && !s.history?.some(e => e.cycle===s.cycle && e.type==='accepted')) return;
  for (const command of s.checks) {
    ensure(next.some(c => JSON.stringify(c) === JSON.stringify(command)),
      'Keep all earlier checks for regression coverage. Repeat --check for each command.');
  }
}
