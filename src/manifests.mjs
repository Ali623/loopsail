import {sourceEntries,readSource} from './guard.mjs';
import {fileRole} from './stack.mjs';
import {proofIssue} from './policy.mjs';
import {digest} from './util.mjs';

// Collect once per successful run. No file contents or absolute paths enter state.
export function testManifest(root,state) {
  const files = [];
  for (const entry of sourceEntries(root)) {
    if (entry.reason || fileRole(entry.path) !== 'test') continue;
    const source = readSource(entry);
    if (source.hash) files.push([entry.path,source.hash]);
  }
  files.sort(([a],[b]) => a < b ? -1 : a > b ? 1 : 0);
  const manifest = {baseline:state.testBaseline ?? 'absent',files};
  const id = digest(JSON.stringify(manifest));
  state.testManifests ??= {};
  state.testManifests[id] ??= manifest;
  return id;
}

export function definitionIssue(root,state) {
  const p=state.policy;
  if(!p?.reproduction?.manifest && !p?.protectedCases?.length)return;
  const snapshot={...state,testManifests:{...state.testManifests}};
  return proofIssue(snapshot,undefined,testManifest(root,snapshot));
}
