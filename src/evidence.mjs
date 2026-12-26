export function assessment(s, stale) {
  const criteria = (s.brief?.criteria ?? []).map((text,index) => ({
    id:index+1, text,
    observations:s.tasks.filter(t => t.done).flatMap(t =>
      (t.evidence ?? []).filter(e => e.criterion === index+1).map(e => ({
        task:t.id, detail:e.detail, checks:t.reviewChecks ?? []
      })))
  }));
  const missing = criteria.filter(c => !c.observations.length).map(c => c.id);
  const readiness = stale ? 'stale' : s.stage !== 'ready' ? 'incomplete'
    : s.verification?.manual ? 'manual-only'
    : !s.verification?.results?.length ? 'unverified'
    : missing.length || !criteria.length ? 'checks-only' : 'reviewed-with-evidence';
  return {readiness, missing, criteria};
}

export function gate(s, scan) {
  const evidence=assessment(s,s.verification != null && s.verification.fingerprint !== scan.revision);
  const blockers=[];
  if(evidence.readiness !== 'reviewed-with-evidence') blockers.push(evidence.readiness);
  if(!s.tasks.length || s.tasks.some(t=>!t.done || !t.reviewChecks?.length))
    blockers.push('Every task needs automated checks before acceptance');
  if(!s.checks.length || s.verification?.results?.length !== s.checks.length ||
      s.verification?.results?.some(r=>!r.passed)) blockers.push('Missing or failed final checks');
  for(const issue of scan.issues) {
    if(issue.severity==='block' || issue.rule==='weak assertion')
      blockers.push(issue.path+' | '+issue.rule);
  }
  return {passed:!blockers.length,blockers,missing:evidence.missing,revision:scan.revision,
    excluded:scan.excluded,reviewFindings:scan.issues.length};
}
