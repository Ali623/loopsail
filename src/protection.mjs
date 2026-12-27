import fs from 'node:fs';
import path from 'node:path';
import {fingerprint, ensure, Stop} from './util.mjs';
import {record, reopen} from './workflow.mjs';

export function testBaseline(root) {
  const folder = path.join(root, 'independent-tests');
  const stat = fs.lstatSync(folder, {throwIfNoEntry:false});
  if (!stat) return 'absent';
  ensure(stat.isDirectory(), 'Expected a real independent-tests directory.');
  return fingerprint(folder, {strict:true});
}

export function checkBaseline(root, state) {
  if ((state.testBaseline ?? 'absent') !== testBaseline(root))
    throw new Stop('Independent tests changed. Restore them or inspect loopsail protect before approving a new baseline.');
}

export function protect(store, state, options) {
  const current = testBaseline(store.root);
  const previous = state.testBaseline ?? 'absent';
  if (current === previous && !options.yes) return {previous, current, next:'No baseline changes.'};
  if (!options.yes) return {previous, current,
    next:'Inspect independent-tests, then run loopsail protect --yes --revision '+current};
  ensure(options.revision === current, 'Baseline changed or missing. Inspect loopsail protect again.');
  if (current !== previous) {
    if (['review','final','ready'].includes(state.stage))
      reopen(state, 'Independent tests changed. Run checks and review again.');
    state.testBaseline = current;
    record(state, 'tests-approved', current, {previous});
    store.save(state);
  }
  return {previous, current, stage:state.stage};
}
