import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {ensure,exists,fingerprint} from './util.mjs';
import {read,save,local} from './project.mjs';
import {inventory} from './guard.mjs';

function git(root,...args){
  const r=spawnSync('git',['-C',root,...args],{encoding:'utf8',timeout:20000});
  ensure(r.status===0,r.stderr?.trim()||'Git failed.');
  return r.stdout.trim();
}
function token(s){
  ensure(/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,60}$/.test(s||''),'Choose a short ID with letters, digits, underscore or hyphen.');
  return s;
}
export function team(root,action,o){
  const raw=git(root,'rev-parse','--git-common-dir');
  const dir=path.resolve(root,raw,'loopsail-claims');
  if(!exists(dir))fs.mkdirSync(dir,{mode:0o700});
  ensure(fs.lstatSync(dir).isDirectory(),'Invalid claims folder.');
  if(action==='list')return fs.readdirSync(dir).filter(f=>f.endsWith('.json')).map(f=>JSON.parse(fs.readFileSync(path.join(dir,f))));
  const id=token(o.id),owner=token(o.owner),file=path.join(dir,id+'.json');
  if(action==='claim'){
    const claim={id,owner,base:git(root,'rev-parse','HEAD'),at:new Date().toISOString()};
    ensure(!exists(file),'Task already claimed.');
    fs.writeFileSync(file,JSON.stringify(claim),{flag:'wx'});
    return claim;
  }
  ensure(exists(file)&&JSON.parse(fs.readFileSync(file)).owner===owner,'No matching local task claim.');
  if(action==='release'){fs.unlinkSync(file);return {released:id};}
  ensure(action==='worktree','Use team claim, release, worktree or list.');
  const target=path.resolve(root,'..',path.basename(root)+'-'+id);
  ensure(!exists(target),'Existing target, choose another task ID.');
  git(root,'worktree','add','-b','loopsail/'+id,target,JSON.parse(fs.readFileSync(file)).base);
  return {worktree:target,branch:'loopsail/'+id};
}
export function workspace(root,action,o){
  const config=read(root,'workspace.json',[]);
  if(action==='add'){
    const id=token(o.id);
    ensure(o.path,'Use --path to register an existing component.');
    const dir=fs.realpathSync(path.resolve(root,o.path));
    ensure(fs.statSync(dir).isDirectory(),'Expected component directory.');
    const item={id,dir,contract:o.contract||null};
    save(root,'workspace.json',[...config.filter(e=>e.id!==id),item]);
    return item;
  }
  ensure(action==='status','Use workspace add or status.');
  const components=config.map(item=>{
    let head=null;
    try{head=git(item.dir,'rev-parse','HEAD');}catch{}
    return {...item,head,revision:fingerprint(item.dir)};
  });
  const consistent=new Set(config.map(c=>c.contract).filter(Boolean)).size<=1;
  if(!consistent)process.exitCode=1;
  return {components,matchingDeclaredContracts:consistent};
}
export function stage(store,s,name,o){
  const root=store.root;
  ensure(s.stage==='ready'&&s.verification?.results?.length&&s.verification.fingerprint===fingerprint(root),'Current automated verification required.');
  const id=token(name);
  const component=path.join(root,id);
  ensure(exists(component)&&fs.lstatSync(component).isDirectory(),'Expected a top-level component folder.');
  const data=inventory(component,true);
  ensure(data.files.length&&!data.issues.length&&data.bytes<=384*1024&&!data.omitted.length,'Stage a small, clean text component. Check exclusions with context.');
  const d=local(root,true),target=path.join(d,'stage-'+id+'-'+data.revision.slice(0,12));
  if(!o.yes)return {preview:true,component:id,files:data.files.map(f=>f.path),target};
  ensure(!exists(target),'Snapshot exists. Existing artifacts are never replaced.');
  fs.mkdirSync(target);
  try{
    for(const f of data.files){
      const p=path.join(target,f.path);
      fs.mkdirSync(path.dirname(p),{recursive:true});
      fs.writeFileSync(p,f.content,{flag:'wx',mode:fs.statSync(path.join(component,f.path)).mode&0o777});
    }
    ensure(fingerprint(target)===data.revision&&fingerprint(root)===s.verification.fingerprint,'Source changed during staging.');
  }catch(e){fs.rmSync(target,{force:true,recursive:true});throw e;}
  const key='stage-'+id+'.json';
  const previous=read(root,key);
  save(root,key,{target,revision:data.revision,at:new Date().toISOString(),
    previous:previous?.revision??null});
  return {localSnapshot:target,revision:data.revision,remoteDeployment:false};
}
export function share(s){
  return {goal:s.goal,criteria:s.brief?.criteria,architecture:s.design,cycle:s.cycle,
    tasks:s.tasks.map(({id,title,role,depends,acceptance,done})=>({id,title,role,depends,acceptance,done}))};
}

export function restoreStage(root,name,confirm) {
  const id=token(name);
  const key='stage-'+id+'.json';
  const state=read(root,key);
  const revision=state?.previous;
  ensure(typeof revision==='string' && /^[a-f0-9]{64}$/.test(revision),'No earlier snapshot available.');
  const target=path.join(local(root),'stage-'+id+'-'+revision.slice(0,12));
  ensure(fs.lstatSync(target,{throwIfNoEntry:false})?.isDirectory() &&
    fingerprint(target)===revision,'Earlier snapshot missing or changed.');
  if(confirm) save(root,key,{target,revision,previous:state.revision,at:new Date().toISOString()});
  return {preview:!confirm,target,revision,remoteDeployment:false};
}
