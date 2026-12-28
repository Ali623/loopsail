import {beforeWork} from './policy.mjs';
import {guardWork} from './worktree.mjs';
import {requireHost} from './execution.mjs';
import {testManifest,definitionIssue} from './manifests.mjs';
import {checkBaseline} from './protection.mjs';
import { ensure, Stop, fingerprint } from './util.mjs';
import { ask, checks } from './process.mjs';
import { packet } from './context.mjs';
import { checked, guard, record, result } from './workflow.mjs';

export async function testStage(root, state, timeout, log, manual) {
  ensure(['check','final'].includes(state.stage), 'No check is due. Run loopsail next.');
  beforeWork(state);
  requireHost(state);
  checkBaseline(root,state);
  const before = fingerprint(root);
  guard(state, before);
  const issue=definitionIssue(root,state);
  if(issue){state.policy.issue=issue;record(state,'workflow-paused',issue.reason,{issue});return;}
  const runs = manual ? [] : await checks(root, state.checks, timeout, log);
  checkBaseline(root,state);
  const manifest = !manual && runs.every(r => r.passed) ? testManifest(root,state) : undefined;
  const after = fingerprint(root);
  if (before !== after && runs.every(r => r.passed)) {
    if (state.stage === 'check') throw new Stop('Files changed during checks. Inspect the changes and repeat loopsail check.');
    throw new Stop('Files changed during final checks. Run loopsail reopen and review the changes.');
  }
  checked(state, runs, after, manual ?? null,manifest);
  if(state.policy?.issue)log(state.policy.issue.reason);
  if (state.stage === 'fix') log('Check failed. ' + state.feedback.message);
}

// Persist one transition at a time. Never interpret agent text as a command.
export async function auto(store, s, config) {
  requireHost(s);
  const { agent, reviewer, maxSteps, maxFixes, timeout, log } = config;
  function pause(reason) {
    record(s, 'paused', reason);
    store.save(s);
    throw new Stop(reason);
  }
  for (let step = 0; step < maxSteps; step++) {
    if(s.policy?.issue)throw new Stop(s.policy.issue.reason+' '+s.policy.issue.action);
    if (s.stage === 'ready') {
      guard(s, fingerprint(store.root));
      return;
    }
    if (s.blocker) pause('Needs input: ' + s.blocker + ' Use loopsail answer "your decision".');
    if (s.stage === 'confirm') pause('Plan ready. Run loopsail next, then loopsail approve or loopsail revise "your feedback".');
    if (s.stage === 'fix' && s.tasks[s.index].fixes >= maxFixes) {
      pause('Repair limit reached. Inspect loopsail next. Fix manually or explicitly raise --max-fixes.');
    }
    const testing = ['check','final'].includes(s.stage);
    const worker = s.stage === 'review' && reviewer ? reviewer : agent;
    const label = testing ? 'local checks' : worker.label;
    log('Step ' + (step + 1) + '/' + maxSteps + ' | ' + s.stage + ' | ' + label);
    try {
      if (testing) {
        await testStage(store.root, s, timeout, log);
      } else {
        const readOnly = !['build','fix'].includes(s.stage);
        if(!readOnly)guardWork(store.root,s,[],true);
        const snapshot = readOnly ? fingerprint(store.root) : null;
        if (readOnly) guard(s, snapshot);
        const reply = worker.respond ? await worker.respond(packet(s)) : await ask(store.root, worker, packet(s), timeout);
        if (readOnly && fingerprint(store.root) !== snapshot) {
          throw new Stop('Files changed during ' + s.stage + '. Inspect edits before continuing. No approval was recorded.');
        }
        result(s, reply, worker.label);
      }
    } catch (e) {
      // Preserve the last successful checkpoint even if a driver returned partial data.
      const last = store.load();
      record(last, 'paused', e.message);
      store.save(last);
      throw new Stop(e.message);
    }
    store.save(s);
    if (s.stage === 'ready') return;
    if (s.stage === 'confirm') pause('Plan ready. Review with loopsail next, then loopsail approve or loopsail revise "feedback".');
    if (s.blocker) pause('Needs input: ' + s.blocker + ' Use loopsail answer "your decision".');
  }
  pause('Step budget reached. Inspect loopsail next and rerun auto to resume.');
}
