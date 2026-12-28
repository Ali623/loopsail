import {ensure} from './util.mjs';
import {record} from './workflow.mjs';

// Older cycles could inherit checks but lose the managed flag.
export function requiresIsolation(state) {
  if (state.managed) return true;
  if (state.hostApproved || !state.checks.length) return false;
  const commands = new Set(state.checks.map(c => JSON.stringify(c)));
  for (const prior of [...(state.archives ?? [])].reverse()) {
    if (prior.managed && prior.checks.some(c => commands.has(JSON.stringify(c)))) return true;
    if (prior.hostApproved) break;
  }
  return false;
}

export function requireHost(state) {
  ensure(!requiresIsolation(state),
    'Managed checks require isolation. Use loopsail run or inspect loopsail execution host before switching.');
}

export function hostSwitch(store, s, options) {
  ensure(requiresIsolation(s), 'Already using host execution.');
  ensure(s.stage === 'brief' && !s.blocker,
    'Switch only at the start of a new feature, before planning. Continue with loopsail run.');
  ensure(!s.baseline,'A managed baseline is already recorded. Continue with managed checks.');
  const revision = s.history.length;
  if (!options.yes) return {
    revision, from:'managed', to:'host', discardedChecks:s.checks,
    warning:'Host checks can run with your account permissions. Authorize fresh commands after switching.',
    confirm:'loopsail execution host --yes --revision '+revision
  };
  ensure(options.revision === String(revision), 'Review loopsail execution host again. Missing or stale revision.');
  const discardedChecks = s.checks;
  s.checks = [];
  delete s.managed;
  delete s.reviewProvider;
  s.hostApproved = true;
  record(s,'host-approved','Owner switched to host execution and cleared commands.',{discardedChecks});
  store.save(s);
  return {environment:'host',checks:[],next:'loopsail next'};
}
