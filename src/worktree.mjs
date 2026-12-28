import {beforeWork} from './policy.mjs';
import {spawnSync} from 'node:child_process';
import {digest,ensure,fingerprint} from './util.mjs';

// Keep Git paths local. No index refresh, network, submodule or filter helpers.
export function gitState(root) {
  const env={...process.env,LC_ALL:'C',GIT_OPTIONAL_LOCKS:'0',GIT_NO_LAZY_FETCH:'1',
    GIT_TERMINAL_PROMPT:'0',GIT_ALLOW_PROTOCOL:''};
  const flags=['-C',root,'-c','core.fsmonitor=false','-c','core.untrackedCache=false'];
  const git=(...args)=>spawnSync('git',[...flags,...args],{
    env,encoding:'utf8',timeout:4000,maxBuffer:2*1024*1024,windowsHide:true
  });
  const result={status:'unknown',branch:null,head:null,staged:[],unstaged:[],untracked:[],conflicts:[]};
  const prefix=git('rev-parse','--show-prefix');
  if(prefix.status!==0) {
    if(!prefix.error && /not a git repository/i.test(prefix.stderr)) result.status='absent';
    return result;
  }
  const filters=git('config','--name-only','--get-regexp','^filter\\..*\\.(process|clean|required)$');
  if(filters.status===0) {
    const keys=filters.stdout.trim().split('\n');
    if(keys.length>100 || keys.some(k=>!/^filter\.[\w.-]+\.(process|clean|required)$/.test(k)))return result;
    for(const key of keys) flags.push('-c',key+(key.endsWith('.required')?'=false':'='));
  } else if(filters.status!==1) return result;
  const branch=git('symbolic-ref','--short','-q','HEAD');
  const head=git('rev-parse','--verify','-q','HEAD');
  const staged=git('ls-files','--stage','-z','--','.');
  if(staged.status!==0)return result;
  const changes=git('status','--porcelain=v1','-z','--no-renames','--untracked-files=all','--ignore-submodules=all','--','.');
  if(changes.status!==0 || ![0,1].includes(branch.status) || ![0,1].includes(head.status) ||
    changes.stdout.includes('\ufffd')) return result;
  result.branch=branch.stdout.trim()||null;
  result.head=head.stdout.trim()||null;
  const parent=prefix.stdout.replace(/\r?\n$/,'');
  const entries=changes.stdout.split('\0').filter(Boolean);
  if(entries.length>10000) return result;
  for(const entry of entries) {
    const code=entry.slice(0,2), name=entry.slice(3);
    if(!name.startsWith(parent)) return result;
    const key=name.slice(parent.length);
    if(['DD','AU','UD','UA','DU','AA','UU'].includes(code)) result.conflicts.push(key);
    else if(code==='??') result.untracked.push(key);
    else {
      if(code[0]!==' ') result.staged.push(key);
      if(code[1]!==' ') result.unstaged.push(key);
    }
  }
  result.status='available';
  result.index=digest(staged.stdout+'\0'+changes.stdout);
  return result;
}

export const dirty = git => [...new Set([...git.staged,...git.unstaged,...git.untracked,...git.conflicts])];

export function ensureWritable(git) {
  ensure(git.status!=='unknown','Git status unavailable or exceeds limits. Check Git access and retry before automated writes.');
  ensure(!git.conflicts.length,'Resolve Git conflicts before automated writes.');
}

export const stamp = tree => digest(JSON.stringify([tree.revision,tree.git]));

// Direct editors and trusted drivers run outside the proposal protocol.
export function guardWork(root,state,paths=[],driver=false) {
  if(state.policy) {
    beforeWork(state,paths);
    ensure(["build","fix"].includes(state.stage),"Apply only during build or repair.");
  }
  if(!state.arrival && !state.baseline)return;
  ensure(state.baseline && ['build','fix'].includes(state.stage),
    'Finish baseline capture and approve the plan before writing.');
  const b=state.baseline;
  const git=gitState(root);
  ensureWritable(git);
  const approved=state.writeReview ?? b.tree.git;
  ensure(git.branch===approved.branch && git.head===approved.head,
    'Git branch or HEAD changed. Inspect loopsail baseline review.');
  const current=stamp({git,revision:fingerprint(root)});
  const started=state.history.some(e=>e.cycle===state.cycle && ['built','files','apply','reproduced'].includes(e.type));
  if(!started) ensure(current===(state.writeReview?.stamp ?? stamp(b.tree)),
    'Starting point changed. Inspect loopsail baseline review before automated work.');
  const protectedFiles=state.writeReview?.dirty ?? b.dirty;
  if(driver)ensure(!protectedFiles.length,'Use guided edits or scoped proposals to preserve existing dirty files.');
  const protectedPaths=new Set(protectedFiles.map(p=>p.toLowerCase()));
  for(const key of paths) {
    if(!protectedPaths.has(key.toLowerCase()))continue;
    ensure(state.writeGrants?.stamp===current && state.writeGrants.paths.includes(key),
      'Existing work at '+key+'. Preview loopsail baseline allow --scope '+JSON.stringify(key)+' before writing.');
  }
}
