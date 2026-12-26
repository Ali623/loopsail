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
