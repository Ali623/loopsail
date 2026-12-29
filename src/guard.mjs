import {guardWork} from './worktree.mjs';
import {randomUUID} from 'node:crypto';
import {Store} from './store.mjs';
import fs from 'node:fs';
import path from 'node:path';
import {atomic,digest,ensure,exists,fingerprint} from './util.mjs';
import {read,save} from './project.mjs';

const skip=new Set(['.git','.hg','.svn','.loopsail','.loopsail-kit','.edai','node_modules','venv','.venv','dist','build','target','out','vendor','coverage','__pycache__','.cache','.next','.gradle','.mypy_cache','.pytest_cache','.turbo','.nuxt','.tox','bin-debug']);
const hidden=/(^\.|^(?:env|keyfile|private|service[-_]?account|secret|credentials?)(?:[-_.]|$)|^(?:id_rsa|id_ed25519|credentials|secrets?|auth|tokens?)(?:\.|$)|\.(?:key|pem|p12|pfx|crt|kdbx|sqlite3?|db|log|pyc)$)/i;
export const secret=/-----BEGIN (?:[A-Z ]+ )?PRIVATE KEY-----|(?:password|token|secret|api[_-]?key)["']?\s*[:=]\s*["'][^"'$\s]{8,}["']|\b(?:ghp_|github_pat_|sk-live-|sk-proj-)[a-zA-Z0-9_-]{12,}/i;
const protectedFile=/^(?:AGENTS|CLAUDE|GEMINI|LoopSail|CONVENTIONS)\.md$/i;
const safeComponent=/^[\p{L}\p{N}_@+][\p{L}\p{N}\p{M}._ @+-]*$/u;
// Shared traversal keeps eligibility rules identical for inventories and search.
export function* sourceEntries(root, scopes=[]) {
  function* walk(dir) {
    const entries = fs.readdirSync(dir,{withFileTypes:true});
    for (const entry of entries.sort((a,b)=>a.name.localeCompare(b.name))) {
      const full = path.join(dir,entry.name);
      const key = path.relative(root,full).split(path.sep).join('/');
      if (scopes.length && !scopes.some(s=>s===key || key.startsWith(s+'/') || s.startsWith(key+'/'))) continue;
      if (skip.has(entry.name) || hidden.test(entry.name) || entry.isSymbolicLink()) {
        yield {path:key,reason:'private, generated or linked'};
      } else if (entry.isDirectory()) {
        yield* walk(full);
      } else {
        const stat = fs.lstatSync(full,{bigint:true});
        if (!stat.isFile() || stat.size > 512n*1024n) {
          yield {path:key,reason:'large or special'};
          continue;
        }
        const stamp = [stat.dev,stat.ino,stat.size,stat.mtimeNs,stat.ctimeNs].join(':');
        yield {path:key,full,stamp};
      }
    }
  }
  yield* walk(root);
}

export function readSource(entry) {
  const raw = fs.readFileSync(entry.full);
  const text = raw.toString();
  if (raw.includes(0) || !Buffer.from(text).equals(raw)) return {reason:'binary'};
  if (secret.test(text)) return {reason:'potential secret'};
  return {hash:digest(raw),bytes:raw.length,text};
}

export function inventory(root,withText=false,scopes=[]) {
  const files=[],omitted=[],issues=[];
  let bytes=0;
  for (const entry of sourceEntries(root,scopes)) {
    const key=entry.path;
    const source=entry.reason ? entry : readSource(entry);
    if (source.reason) {
      if (source.reason==='potential secret') {
        issues.push({severity:'block',path:key,rule:'possible credential',action:'Review and remove sensitive literals before sharing.'});
      }
      omitted.push({path:key,reason:source.reason});
      continue;
    }
    bytes+=source.bytes;
    const item={path:key,hash:source.hash,bytes:source.bytes};
    if(withText && bytes<=384*1024)item.content=source.text;
    files.push(item);
  }
  return {files,omitted,issues,bytes,revision:scopes.length ? null : fingerprint(root)};
}

export function output(root,key){
  ensure(typeof key==='string' && key.length<=300 && !path.isAbsolute(key),'Invalid proposal path.');
  const parts=key.split('/');
  let dir=root;
  for(const name of parts){
    ensure(safeComponent.test(name)&&!/[. ]$/.test(name)&&!skip.has(name)&&!hidden.test(name)&&!protectedFile.test(name)&&!/^(?:nul|prn|aux|con|com[1-9Â¹Â²Â³]|lpt[1-9Â¹Â²Â³])(\.|$)/i.test(name),'Unsafe component '+name);
    dir=path.join(dir,name);
    if(exists(dir)) {
      const st=fs.lstatSync(dir);
      ensure(!st.isSymbolicLink()&&(st.isDirectory()||st.isFile()&&st.nlink===1),'Unsafe link or special file.');
    }
  }
  return dir;
}
function current(p){
  if(!exists(p))return null;
  const st=fs.lstatSync(p);
  ensure(st.isFile()&&st.size<=512*1024,'Expected small text file.');
  const buf=fs.readFileSync(p);
  ensure(!buf.includes(0)&&buf.equals(Buffer.from(buf.toString()))&&!secret.test(buf.toString()),'Excluded input file.');
  return {hash:digest(buf),text:buf.toString(),mode:st.mode&0o777};
}
function write(root,row,undo=false){
  const file=output(root,row.path);
  const old=undo?row.after:row.before,next=undo?row.before:row.after;
  const actual=current(file)?.hash??null;
  if(actual===(next?.hash??null))return;
  ensure(actual===(old?.hash??null),'Refusing concurrent change to '+row.path);
  if(!next){fs.unlinkSync(file);return;}
  fs.mkdirSync(path.dirname(file),{recursive:true});
  atomic(file,next.text);
  fs.chmodSync(file,next.mode);
}
export function recover(root,rollback=false){
  const key=rollback?'checkpoint.json':'transaction.json', data=read(root,key);
  ensure(data?.active,'No active '+key);
  ensure(!rollback||!read(root,'transaction.json')?.active,'Recover interrupted work first.');
  // A crash after the atomic state rename must keep the committed files.
  const committed=!rollback && data.commitId && new Store(root).load().appliedTransaction===data.commitId;
  for(const row of data.rows){
    const h=current(output(root,row.path))?.hash??null;
    ensure(h===row.after.hash||(!rollback&&!committed&&h===(row.before?.hash??null)),'Local edits detected. Preserve '+row.path+' before recovery.');
  }
  if(committed){
    save(root,'checkpoint.json',data);
    save(root,'transaction.json',{active:false});
    return [];
  }
  if(rollback)save(root,'transaction.json',{...data,commitId:null});
  for(const row of [...data.rows].reverse())write(root,row,true);
  save(root,'transaction.json',{active:false});
  save(root,'checkpoint.json',{active:false});
  return data.rows.map(r=>r.path);
}
export function applyFiles(root,proposal,scope,revision,preview=false,commit=null){
  ensure(!read(root,'transaction.json')?.active,'Use loopsail recover first.');
  ensure(Array.isArray(scope)&&scope.length,'Declare allowed files or folders with --scope.');
  ensure(revision===fingerprint(root),'Stale project revision. Refresh context.');
  ensure(!('patch' in proposal)&&!('diff' in proposal)&&Array.isArray(proposal.files)&&proposal.files.length>0&&proposal.files.length<=60,'Expected complete files only.');
  const seen=new Set();
  const rows=proposal.files.map(item=>{
    const key=item.path;
    ensure(typeof key === 'string' && !/^independent-tests(?:\/|$)/i.test(key),
      'Keep independent-tests under owner control.');
    const p=output(root,key);
    ensure(scope.some(s=>s===key||key.startsWith(s.replace(/\/$/,'')+'/')),'Outside approved scope: '+key);
    ensure(!seen.has(key.toLowerCase()),'Duplicate path.');seen.add(key.toLowerCase());
    const before=current(p);
    ensure(item.base===(before?.hash??null),'Stale base for '+key);
    const text=item.content;
    ensure(typeof text==='string'&&!text.includes('\0')&&Buffer.byteLength(text)<=512*1024&&!secret.test(text)&&!/^(\*\*\* Begin Patch|diff --git |@@ |--- .+\r?\n\+\+\+ )/m.test(text),'Invalid whole-file content.');
    return {path:key,before,after:{text,hash:digest(text),mode:before?.mode??0o644}};
  }).filter(r=>r.before?.hash!==r.after.hash);
  ensure(rows.length,'No change proposed.');
  for(const a of rows)for(const b of rows)ensure(!a.path.startsWith(b.path+'/'),'File and folder overlap.');
  const paths=rows.map(r=>r.path);
  const project=new Store(root);
  if(project.present()){
    const state=project.load();
    if(!preview || state.policy)guardWork(root,state,paths);
  }
  if(preview)return paths;
  const tx={active:true,revision,rows,commitId:commit ? randomUUID() : null};
  save(root,'transaction.json',tx);
  try{
    for(const row of rows)write(root,row);
    if(commit)commit(paths,tx.commitId);
    save(root,'checkpoint.json',tx);
    save(root,'transaction.json',{active:false});
  }catch(error){recover(root);throw error;}
  return paths;
}
