import {beforeWork,proofIssue} from './policy.mjs';
import {outcome,environment} from './comparison.mjs';
import {requiresIsolation} from './execution.mjs';
import {testManifest} from './manifests.mjs';
import {checkBaseline} from './protection.mjs';
import {checks} from './process.mjs';
import {confinedChecks} from './managed.mjs';
import {checked, guard, record, reopen} from './workflow.mjs';
import {fingerprint, ensure, Stop} from './util.mjs';
import {scan} from './quality.mjs';
import {gate} from './evidence.mjs';
import {extendGate} from './findings.mjs';
import {read} from './project.mjs';

export async function verify(store, state, timeout, log) {
  const {root} = store;
  if (state.stage !== 'ready') throw new Stop('Work is still at '+state.stage+'. See loopsail next.');
  beforeWork(state);
  guard(state, fingerprint(root));
  checkBaseline(root,state);
  if (!state.checks.length && state.policy)throw new Stop('Manual workflow. Start a new cycle with trusted checks to collect automated evidence.');
  if (!state.checks.length)
    throw new Stop('Manual evidence only. Preview loopsail reopen --task T1 and add a trusted verification command with loopsail check --check.');
  const runs = requiresIsolation(state) ? await confinedChecks(root,state.checks,timeout)
    : await checks(root,state.checks,timeout,log);
  checkBaseline(root,state);
  const manifest = runs.every(r=>r.passed) ? testManifest(root,state) : undefined;
  const revision = fingerprint(root);
  const bad = runs.find(r => !r.passed);
  if (bad) {
    reopen(state, 'Previously accepted checks failed.');
    checked(state, runs, revision);
    store.save(state);
    if(bad.missingExecutable || bad.unsupportedLauncher){const issue=state.policy.issue;throw new Stop(issue.reason+' '+issue.action);}
    throw new Stop('Verification failed. '+bad.reason+' '+bad.output+(state.baseline?' Compare with loopsail report --compare.':''));
  }
  guard(state,revision);
  if(state.baseline)state.latest={revision,...outcome(state.checks,runs,environment(state))};
  const issue=proofIssue(state,runs,manifest);
  if(issue) {
    reopen(state,issue.reason);
    state.policy.issue=issue;
    record(state,'workflow-paused',issue.reason,{issue});
    store.save(state);
    throw new Stop(issue.reason+' '+issue.action);
  }
  state.verification = {fingerprint:revision, results:runs, manual:null, manifest};
  record(state,'verified','Re-ran configured commands.',{results:runs});
  store.save(state);
  return runs;
}

async function findings(input) {
  let text = '';
  for await (const chunk of input.setEncoding('utf8')) {
    text += chunk;
    ensure(text.length <= 512*1024,'Findings report too large.');
  }
  return JSON.parse(text);
}

export async function inspectGate(store,value,strict=false) {
  ensure(!value || value==='-','Pipe a JSON findings report into loopsail gate -');
  // Never wait on an external producer while holding the workflow lock.
  const report = value ? await findings(process.stdin) : undefined;
  return store.write(state => {
    const {root} = store;
    ensure(!read(root,'transaction.json')?.active,'Recover interrupted work first.');
    checkBaseline(root,state);
    const before = fingerprint(root);
    const result = gate(state,scan(root),strict);
    ensure(before === result.revision,'Files changed during inspection. Retry loopsail gate.');
    return value ? extendGate(result,report) : result;
  },true);
}
