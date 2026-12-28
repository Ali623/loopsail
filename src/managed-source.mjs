import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {sourceEntries,readSource} from './guard.mjs';
import {describe,selectContext,focusLimits} from './focus.mjs';
import {normalizeScopes} from './changes.mjs';
import {ensure,count,fingerprint} from './util.mjs';

const workerLimit = focusLimits.bytes;
const projectLimit = 32 * 1024 * 1024;
const fileLimit = 10000;

// Both consumers inspect all eligible inputs, including files beyond the model's view.
// Deliberately keep this path independent of the saved context index.
function inspect(root, visit) {
  const revision = fingerprint(root);
  let bytes = 0, files = 0, excluded = 0;
  for (const entry of sourceEntries(root)) {
    ensure(entry.reason !== 'large or special',
      'Managed input exceeds the per-file limit or is special: '+entry.path+'. Use manual review.');
    if (entry.reason) { excluded++; continue; }
    const source = readSource(entry);
    ensure(source.reason !== 'potential secret','Context held for potential secrets. Run loopsail audit.');
    if (source.reason) { excluded++; continue; }
    bytes += source.bytes;
    files++;
    ensure(bytes <= projectLimit && files <= fileLimit,
      'Managed project exceeds 32 MiB or 10000 eligible files. Use a smaller component or manual review.');
    visit(entry, source);
  }
  return {revision,files,bytes,excluded};
}

export function selectionOptions(cfg) {
  const scopes = normalizeScopes(cfg.focus ?? []);
  ensure(scopes.length || cfg.maxBytes === undefined,'Use --max-bytes with --focus PATH.');
  const limit = count(cfg.maxBytes ?? (scopes.length ? focusLimits.defaultBytes : workerLimit),'max-bytes',1,workerLimit);
  return {scopes,limit};
}

export function workerSource(root,state,cfg={}) {
  const {scopes,limit} = selectionOptions(cfg);
  const rows = new Map(), entries = new Map();
  let files = [], bytes = 0, unresolved = 0;
  const project = inspect(root,(entry,source)=>{
    if (scopes.length) {
      rows.set(entry.path,describe(entry,source));
      entries.set(entry.path,entry);
    } else {
      bytes += source.bytes;
      ensure(bytes <= limit,'Managed source exceeds 384 KiB. Preview context --scope PATH and use run --focus PATH.');
      files.push({path:entry.path,hash:source.hash,bytes:source.bytes,content:source.text});
    }
  });
  if (scopes.length) {
    const view = selectContext(rows,entries,scopes,limit,true);
    ensure(!view.omitted,'Focused files exceed the byte or 200-file limit. Narrow --focus or increase --max-bytes.');
    ({files,bytes,unresolved} = view);
    const visible = new Set(files.map(f=>f.path));
    for (const event of state.history) {
      if (event.cycle!==state.cycle || event.task!==state.index+1 ||
          !['files','apply'].includes(event.type)) continue;
      for (const key of event.paths ?? []) {
        ensure(visible.has(key),'Current task changed '+key+'. Include it with --focus before continuing.');
      }
    }
  }
  ensure(project.revision===fingerprint(root),'Source changed while preparing managed context. Retry run.');
  return {files, revision:project.revision, coverage:{
    scopes, limit, bytes, selected:files.length, eligible:project.files,
    excluded:project.excluded, unresolved, partial:files.length<project.files
  }};
}

export function validateVisibleEdits(reply, data) {
  if (!data.coverage.scopes.length) return;
  ensure(Array.isArray(reply.files),'Expected complete file proposals.');
  const visible = new Map(data.source.map(f=>[f.path,f.bytes]));
  let bytes = data.coverage.bytes;
  for (const file of reply.files) {
    ensure(typeof file?.path === 'string','Expected a proposal path.');
    ensure(typeof file.content === 'string','Expected complete file content.');
    bytes += Buffer.byteLength(file.content) - (visible.get(file.path) ?? 0);
    if (visible.has(file.path)) continue;
    ensure(file.base === null && data.coverage.scopes.some(s=>file.path.startsWith(s+'/')),
      'Proposal outside focused source: '+file.path+'. Include the file or parent with --focus.');
    visible.set(file.path,Buffer.byteLength(file.content));
  }
  ensure(bytes <= data.coverage.limit && visible.size <= focusLimits.files,
    'Proposed files exceed focused review limits. Split the task or increase --max-bytes.');
}

// Copy files one at a time. Never use a worker selection to populate a test workspace.
export async function withCheckWorkspace(root, run) {
  const temp = fs.realpathSync(os.tmpdir());
  const relative = path.relative(fs.realpathSync(root),temp);
  ensure(path.isAbsolute(relative) || relative === '..' || relative.startsWith('..'+path.sep),
    'Choose a system temporary directory outside the project before running managed checks.');
  const work = fs.mkdtempSync(path.join(temp,'loopsail-checks-'));
  try {
    const project = inspect(root,(entry,source)=>{
      const target = path.join(work,entry.path);
      fs.mkdirSync(path.dirname(target),{recursive:true});
      const mode = fs.statSync(entry.full).mode & 0o777;
      fs.writeFileSync(target,source.text,{flag:'wx',mode});
    });
    ensure(project.revision===fingerprint(root),'Source changed while preparing the check workspace.');
    return await run(work,project);
  } finally {
    fs.rmSync(work,{force:true,recursive:true});
  }
}
