import {digest, ensure} from './util.mjs';

export const checkId = argv => digest(JSON.stringify(argv));

function supports(run, criterion) {
  if (!run?.passed || !run.argv || !run.tests?.length) return false;
  const scoped = run.tests.some(t => t.criteria.length);
  return run.tests.some(t => t.passed > 0 && !t.failed && (!scoped || t.criteria.includes(criterion)));
}

// A reviewer selects an existing result. Only the runner supplies its identity.
export function observation(verification, criterion, check) {
  const runs = verification?.results ?? [];
  const matches = runs.filter(r => supports(r, criterion));
  const run = check === undefined ? (matches.length === 1 ? matches[0] : null) : runs[check - 1];
  if (check !== undefined) ensure(Number.isInteger(check) && check > 0 && supports(run, criterion),
    'Choose a passing test check for this criterion, numbered from 1.');
  if (!run) return {};
  return {checkId:checkId(run.argv), command:run.command, revision:verification.fingerprint};
}

export function assessment(s, stale) {
  const final = s.verification?.results ?? [];
  const criteria = (s.brief?.criteria ?? []).map((text,index) => {
    const id = index + 1;
    const observations = s.tasks.filter(t => t.done).flatMap(t =>
      (t.evidence ?? []).filter(e => e.criterion === id).map(e => ({
        ...e, task:t.id, checks:t.reviewChecks ?? [],
        confirmed:!stale && s.stage === 'ready' && Boolean(e.revision) &&
          final.some(r => supports(r,id) && checkId(r.argv) === e.checkId)
      })));
    return {id, key:'C'+s.cycle+'-R'+id, text, observations};
  });
  const missing = criteria.filter(c => !c.observations.length).map(c => c.id);
  const uncovered = criteria.filter(c => !c.observations.some(o => o.confirmed)).map(c => c.id);
  const readiness = stale ? 'stale' : s.stage !== 'ready' ? 'incomplete'
    : s.verification?.manual ? 'manual-only'
    : !final.length ? 'unverified'
    : uncovered.length || !criteria.length ? 'checks-only' : 'reviewed-with-evidence';
  return {readiness, missing, uncovered, criteria};
}

export function gate(s, scan) {
  const evidence = assessment(s, s.verification?.fingerprint !== scan.revision);
  const blockers = [];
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
  return {passed:!blockers.length, blockers, missing:evidence.missing, uncovered:evidence.uncovered,
    revision:scan.revision, excluded:scan.excluded, reviewFindings:scan.issues.length};
}
