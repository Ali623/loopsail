import {inventory} from './guard.mjs';
import {read,save} from './project.mjs';
import {ensure} from './util.mjs';

export function normalizeScopes(scopes) {
  scopes=scopes.map(s=>s.replace(/\\/g,'/').replace(/\/$/,''));
  ensure(scopes.every(s=>s.split('/').every(part=>part && part!=='.' && part!=='..')),
    'Use a project-relative scope such as src or src/app.');
  return scopes;
}

export function changes(root, scopes=[], remember=false) {
  ensure(!remember || !scopes.length,'Save a baseline without --scope.');
  scopes=normalizeScopes(scopes);
  const tree=inventory(root,false,scopes);
  const old=read(root,'index.json');
  const previous=new Map((old?.files ?? []).map(f=>[f.path,f.hash]));
  const files=[];
  const selected=key=>!scopes.length || scopes.some(s=>key===s || key.startsWith(s.replace(/\/$/,'')+'/'));
  for(const file of tree.files) {
    const hash=previous.get(file.path);
    previous.delete(file.path);
    if(selected(file.path) && file.hash!==hash)
      files.push({...file,change:hash?'modified':'added'});
  }
  for(const key of previous.keys()) if(selected(key)) files.push({path:key,change:'removed-or-excluded'});
  if(remember) save(root,'index.json',{revision:tree.revision,files:tree.files});
  return {scopes,baseline:old?.revision??null,revision:tree.revision,saved:remember,files,
    omitted:tree.omitted.length,warnings:tree.issues.length};
}
