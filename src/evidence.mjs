import {identity,policyIssues} from './policy.mjs';
import {ensure} from './util.mjs';

export const checkId = identity;

function supports(run, criterion) {
  if (!run?.passed || !run.argv || !run.tests?.length) return false;
  const scoped = run.tests.some(t => t.cases || t.criteria.length);
  return run.tests.some(t => t.passed > 0 && !t.failed && (!scoped || t.criteria.includes(criterion)));
}

function casesFor(run, criterion) {
  return run.tests.flatMap(t => t.cases ?? [])
    .filter(c => c.status === 'passed' && c.criteria.includes(criterion))
    .map(c => c.id);
}

// A reviewer selects an existing result. Only the runner supplies its identity.
export function observation(verification, criterion, check) {
  const runs = verification?.results ?? [];
  const matches = runs.filter(r => supports(r, criterion));
  const run = check === undefined ? (matches.length === 1 ? matches[0] : null) : runs[check - 1];
  if (check !== undefined) ensure(Number.isInteger(check) && check > 0 && supports(run, criterion),
    'Choose a passing test check for this criterion, numbered from 1.');
  if (!run) return {};
  const cases = casesFor(run,criterion);
  return {checkId:checkId(run.argv), command:run.command, revision:verification.fingerprint,
    ...(cases.length ? {cases} : {})};
}

export function assessment(s, stale) {
  const final = s.verification?.results ?? [];
  const issues = policyIssues(s), invalid = new Set(), compared = new Map();
  const current = s.testManifests?.[s.verification?.manifest];
  const files = new Map(current?.files);
  if (stale) issues.push({code:'stale',reason:'Files changed after checks.',action:'loopsail reopen'});
  if (s.stage === 'ready') for (const task of s.tasks) {
    const id = task.id;
    const action = 'loopsail reopen --task '+id;
    if (!task.done || !task.reviewChecks?.length) {
      issues.push({code:'task-unverified',task:id,reason:id+' lacks automated review checks.',action});
      invalid.add(task);
      continue;
    }
    const previous = s.testManifests?.[task.testManifest];
    if (!task.testManifest || (previous && !previous.files.length && previous.baseline === 'absent')) {
      issues.push({code:'command-only',task:id,advisory:true,
        reason:id+' has no recorded eligible test files. Only command evidence is available.',
        action:'Inspect loopsail context --json and review test coverage.'});
    }
    if (!task.testManifest || (previous && current && task.testManifest === s.verification.manifest)) continue;
    if (!compared.has(task.testManifest)) {
      const paths = previous && current
        ? previous.files.filter(([path,hash]) => files.get(path) !== hash).map(([path]) => path)
        : ['(missing manifest)'];
      if (previous?.baseline !== current?.baseline) paths.push('independent-tests/');
      compared.set(task.testManifest,paths);
    }
    const changed = compared.get(task.testManifest);
    if (changed.length) {
      invalid.add(task);
      issues.push({code:'tests-changed',task:id,paths:changed.slice(0,20),count:changed.length,
        reason:id+' needs review after test changes in '+changed.slice(0,3).join(', '),action});
    }
  }
  const criteria = (s.brief?.criteria ?? []).map((text,index) => {
    const id = index + 1;
    const observations = s.tasks.filter(t => t.done).flatMap(t =>
      (t.evidence ?? []).filter(e => e.criterion === id).map(e => ({
        ...e, task:t.id, checks:t.reviewChecks ?? [],
        confirmed:!stale && !invalid.has(t) && s.stage === 'ready' && Boolean(e.revision) &&
          final.some(r => supports(r,id) && checkId(r.argv) === e.checkId)
      })));
    return {id, key:'C'+s.cycle+'-R'+id, text, observations};
  });
  const missing = criteria.filter(c => !c.observations.length).map(c => c.id);
  const uncovered = criteria.filter(c => !c.observations.some(o => o.confirmed)).map(c => c.id);
  const readiness = stale ? 'stale' : s.stage !== 'ready' ? 'incomplete'
    : s.verification?.manual ? 'manual-only'
    : !final.length ? 'unverified'
    : issues.some(i=>!i.advisory) || invalid.size || uncovered.length || !criteria.length ? 'checks-only' : 'reviewed-with-evidence';
  if (s.stage === 'ready' && !stale) for (const c of criteria) {
    if (!uncovered.includes(c.id)) continue;
    const task = c.observations[0]?.task ?? s.tasks.at(-1)?.id;
    issues.push({code:'uncovered',criterion:c.key,task,
      reason:c.key+' needs a review link to a passing test.',
      action:'loopsail reopen --task '+task});
  }
  return {readiness, missing, uncovered, criteria, issues};
}

function strictIssues(evidence,results) {
  const issues = [];
  for (const criterion of evidence.criteria) {
    const linked = criterion.observations.filter(o => o.cases?.length);
    if (!linked.length) issues.push({code:'cases-required',criterion:criterion.key,
      reason:criterion.key+' needs identified test cases.',
      action:'Use a version 2 reporter and recheck the task.'});
    for (const link of linked) {
      const runs = results.filter(r => supports(r,criterion.id) && checkId(r.argv) === link.checkId);
      const current = new Set(runs.length === 1 ? casesFor(runs[0],criterion.id) : []);
      const missing = link.cases.filter(id => !current.has(id));
      if (missing.length) issues.push({code:'cases-missing',task:link.task,criterion:criterion.key,
        cases:missing,reason:link.task+' lacks a unique passing run for '+criterion.key+' cases '+missing.join(', '),
        action:'Inspect the test selection and rerun loopsail verify.'});
    }
  }
  return issues;
}

export function gate(s, scan, strict=false) {
  const evidence = assessment(s, Boolean(s.verification) && s.verification.fingerprint !== scan.revision);
  if (strict) evidence.issues.push(...strictIssues(evidence,s.verification?.results ?? []));
  const blockers = evidence.issues.filter(i => !i.advisory).map(i => i.reason+' Try '+i.action);
  if (evidence.readiness !== 'reviewed-with-evidence') blockers.push(evidence.readiness);
  if (!scan.implementationFiles) blockers.push('No implementation file detected');
  if (!s.tasks.length || s.tasks.some(t => !t.done || !t.reviewChecks?.length))
    blockers.push('Every task needs automated checks before acceptance');
  const results = s.verification?.results ?? [];
  if (!s.checks.length || results.length !== s.checks.length ||
      results.some((r,i) => !r.passed || !r.argv || checkId(r.argv) !== checkId(s.checks[i])))
    blockers.push('Missing, failed or mismatched final checks');
  if (evidence.uncovered.length) blockers.push('Link each criterion to a passing test during review');
  for (const issue of scan.issues) {
    if (issue.severity === 'block' || issue.rule === 'weak assertion')
      blockers.push(issue.path+' | '+issue.rule);
  }
  return {passed:!blockers.length, blockers, issues:evidence.issues, missing:evidence.missing, uncovered:evidence.uncovered,
    revision:scan.revision, excluded:scan.excluded, reviewFindings:scan.issues.length};
}
