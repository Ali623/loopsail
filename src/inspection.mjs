import {gitState} from './worktree.mjs';
import {inventory} from './guard.mjs';
import {detect,fileRole} from './stack.mjs';
import {focus} from './focus.mjs';

export function snapshot(root) {
  const tree=inventory(root);
  return {revision:tree.revision,files:tree.files.map(f=>[f.path,f.hash]),excluded:tree.omitted.length,git:gitState(root)};
}

export function inspectProject(root,scopes=[],tree=snapshot(root)) {
  const paths=tree.files.map(([key])=>key);
  const names=new Set(paths);
  const git={...tree.git};
  for(const kind of ['staged','unstaged','untracked','conflicts']) {
    const visible=git[kind].filter(name=>names.has(name)).slice(0,100);
    git[kind+'Count']=git[kind].length;
    git[kind]=visible;
  }
  const result={...detect(root),git,files:paths.length,excluded:tree.excluded,
    components:[...new Set(paths.filter(p=>p.includes('/')).map(p=>p.split('/')[0]))].slice(0,30),
    tests:paths.filter(p=>fileRole(p)==='test').slice(0,50)};
  if(scopes.length) {
    const view=focus(root,{scope:scopes,refresh:true,callers:true});
    result.impact={files:view.files.map(f=>({path:f.path,reason:f.reason ?? (f.via?'imported by '+f.via:'selected')})),
      omitted:view.omitted,unresolved:view.unresolved};
  }
  return result;
}

export function overview(info) {
  const g=info.git;
  const lines=['Existing project | '+info.files+' eligible files | '+info.excluded+' excluded',
    'Tools | '+(info.stack.join(', ')||'unknown'),
    'Possible components | '+(info.components.slice(0,8).map(x=>JSON.stringify(x)).join(', ')||'root'),
    'Test candidates | '+(info.tests.slice(0,5).map(x=>JSON.stringify(x)).join(', ')||'none detected'),
    g.status==='available'?'Git | '+JSON.stringify(g.branch||'detached HEAD')+' | '+g.stagedCount+' staged, '+
      g.unstagedCount+' unstaged, '+g.untrackedCount+' untracked, '+g.conflictsCount+' conflicts':'Git | '+g.status];
  if(info.impact) lines.push(...info.impact.files.slice(0,12).map(f=>JSON.stringify(f.path)+' | '+JSON.stringify(f.reason)),
    info.impact.omitted+' omitted, '+info.impact.unresolved+' unresolved imports');
  return lines.join('\n');
}
