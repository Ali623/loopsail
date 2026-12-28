import {fileRole} from './stack.mjs';
import {sourceEntries,readSource} from './guard.mjs';
import {read,save} from './project.mjs';
import {normalizeScopes} from './changes.mjs';
import {references,resolveReference} from './dependencies.mjs';
import {count,ensure} from './util.mjs';

const cacheName = 'context-index.json';
const version = 1;
export const focusLimits = Object.freeze({bytes:384*1024, defaultBytes:96*1024, files:200});

function loadIndex(root) {
  let index;
  try { index = read(root,cacheName); }
  catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
  }
  const rows = new Map();
  if (index?.version === version && Array.isArray(index.rows)) {
    for (const row of index.rows) {
      if (typeof row?.path !== 'string' || typeof row.stamp !== 'string' ||
          !Number.isSafeInteger(row.bytes) || row.bytes < 0 || row.bytes > 512*1024 ||
          !/^[a-f0-9]{64}$/.test(row.hash) || !Array.isArray(row.refs) ||
          row.refs.length > 128 || row.refs.some(k=>typeof k !== 'string' || k.length > 512)) continue;
      rows.set(row.path,row);
    }
  }
  return rows;
}

export function describe(entry, source) {
  return {path:entry.path,stamp:entry.stamp,bytes:source.bytes,hash:source.hash,
    refs:references(entry.path,source.text)};
}

// This index is advisory. Only a fresh inventory can supply a write revision.
export function focus(root, options) {
  const scopes = normalizeScopes(options.scope ?? []);
  ensure(scopes.length,'Provide at least one --scope for focused context.');
  const limit = count(options['max-bytes'] ?? focusLimits.defaultBytes,'max-bytes',1,focusLimits.bytes);
  const previous = options.refresh ? new Map() : loadIndex(root);
  const rows = new Map(), entries = new Map();
  let reused = 0, scanned = 0, excluded = 0;
  for (const entry of sourceEntries(root)) {
    if (entry.reason) { excluded++; continue; }
    let row = previous.get(entry.path);
    if (row && row.stamp === entry.stamp) {
      reused++;
    } else {
      scanned++;
      const source = readSource(entry);
      if (source.reason) { excluded++; continue; }
      row = describe(entry,source);
    }
    rows.set(entry.path,row);
    entries.set(entry.path,entry);
  }

  const selection = selectContext(rows,entries,scopes,limit,options.source);
  if (options.callers) {
    const selected=new Set(selection.files.map(f=>f.path));
    for (const row of rows.values()) {
      if (selected.has(row.path)) continue;
      const target=row.refs.map(ref=>resolveReference(ref,rows)).find(k=>selected.has(k));
      if (!target) continue;
      if (selection.files.length>=focusLimits.files || selection.bytes+row.bytes>limit) {
        selection.omitted++;
        continue;
      }
      selection.files.push({path:row.path,reason:(fileRole(row.path)==='test'?'test imports ':'imports ')+target});
      selection.bytes+=row.bytes;
    }
  }
  if (options.yes) save(root,cacheName,{version,rows:[...rows.values()]});
  return {revision:null,scopes,limit,...selection,excluded,
    index:{scanned,reused,saved:Boolean(options.yes)}};
}

// Managed callers provide a fresh index. Handoff previews may reuse metadata.
export function selectContext(rows,entries,scopes,limit,includeSource) {
  const queue = [], seen = new Set(), files = [];
  function enqueue(key, via) {
    if (seen.has(key)) return;
    seen.add(key);
    queue.push({key,via});
  }
  for (const scope of scopes) {
    const before = seen.size;
    if (rows.has(scope)) enqueue(scope,null);
    else for (const key of rows.keys()) if (key.startsWith(scope+'/')) enqueue(key,null);
    ensure(seen.size > before || seen.has(scope) || queue.some(item=>item.key.startsWith(scope+'/')),
      'No eligible files for scope '+scope+'. Inspect loopsail context --json.');
  }

  let bytes = 0, unresolved = 0, omitted = 0;
  for (let cursor=0; cursor<queue.length; cursor++) {
    const {key,via} = queue[cursor];
    let row = rows.get(key);
    if (row.bytes > limit-bytes || files.length >= focusLimits.files) { omitted++; continue; }
    let content;
    if (includeSource) {
      // Neither paths nor the import graph in the cache can authorize a content read.
      const source = readSource(entries.get(key));
      ensure(!source.reason && source.hash === row.hash && source.bytes === row.bytes,
        'Selection changed. Refresh the context index before requesting source.');
      content = source.text;
      row = describe(entries.get(key),source);
    }
    files.push({path:key, via, bytes:row.bytes, hash:row.hash, content});
    bytes += row.bytes;
    for (const ref of row.refs) {
      const match = resolveReference(ref,rows);
      if (match) enqueue(match,key);
      else unresolved++;
    }
  }
  return {bytes,files,omitted,unresolved};
}
