import {welcome} from './guide.mjs';
import {workflowDir} from './store.mjs';
import fs from 'node:fs';
import path from 'node:path';
import {createInterface} from 'node:readline/promises';
import {spawnSync} from 'node:child_process';
import {atomic, digest, ensure, exists} from './util.mjs';
import {agreement, bridges} from './context.mjs';

export const names = {claude:'Claude Code',codex:'Codex',gemini:'Gemini CLI',opencode:'OpenCode',
  aider:'Aider',copilot:'GitHub Copilot CLI',generic:'Other / custom',manual:'Manual'};
export const roles = {
  analyst:'Define the user outcome and testable acceptance criteria.',
  architect:'Plan small tasks in dependency order. Declare exact files and public contracts.',
  designer:'Follow the approved visual direction. Include keyboard, responsive and error states.',
  frontend:'Build the interface against the API contract and check accessible interaction.',
  backend:'Enforce data validation, ownership and the approved API contract.',
  developer:'Implement only this task and preserve public behavior.',
  qa:'Check each acceptance criterion against the implementation and tests. Require meaningful edge cases.',
  security:'Check data exposure, role boundaries and secret handling. Give concrete findings.',
  reviewer:'Check the implementation against the approved scope and evidence. Request changes for gaps.',
  operations:'Prepare reproducible builds, configuration, health checks and recovery instructions.'
};
export function local(root,create=false) {
  const d=path.join(root,'.loopsail-kit');
  if (exists(d)) {
    ensure(fs.lstatSync(d).isDirectory(),'Expected a real .loopsail-kit directory.');
    ensure(fs.readFileSync(regular(d,'.gitignore'),'utf8')==='*\n','Unknown setup directory. Nothing changed.');
  } else if (create) {
    fs.mkdirSync(d,{mode:0o700});
    fs.writeFileSync(path.join(d,'.gitignore'), '*\n',{flag:'wx'});
  }
  return d;
}
function regular(dir,key) {
  const f=path.join(dir,key);
  ensure(!exists(f)||fs.lstatSync(f).isFile(),'Unsafe local file '+key);
  return f;
}
export function read(root,key,def=null) {
  const f=regular(local(root),key);
  return exists(f)?JSON.parse(fs.readFileSync(f,'utf8')):def;
}
export function save(root,key,data) {
  atomic(regular(local(root,true),key),JSON.stringify(data,null,2)+'\n');
}
export function page(root,key,text) {
  const file=regular(local(root,true),key);
  atomic(file,text);
  return file;
}
export async function dialog(fn) {
  ensure(process.stdin.isTTY && process.stdout.isTTY,'Interactive terminal needed. Supply --agent or use start "Goal" with flags.');
  const rl=createInterface({input:process.stdin,output:process.stdout});
  const ask=async q=>(await rl.question(q+' ')).trim();
  const pick=async (q,items,reason='',back=false)=>{
    console.log('\n'+q);
    items.forEach(([k,label],i)=>console.log('  '+(i+1)+'. '+label+(i===0&&reason?' (recommended)':'')));
    if(reason) console.log('  Why? '+reason);
    while(true) {
      const t=await ask('Number [1]'+(back?' · b back · q save and quit':' · q quit'));
      if(t==='q') return null;
      if(back && t==='b') return 'back';
      const k=items[Number(t||1)-1]?.[0];
      if(k) return k;
      console.log('Choose a number from 1 to '+items.length+'.');
    }
  };
  try {return await fn(ask,pick);} finally {rl.close();}
}
export function locate(name) {
  if(!['claude','codex','gemini','opencode','aider','copilot'].includes(name)) return null;
  for(const d of (process.env.PATH||'').split(path.delimiter).filter(path.isAbsolute)) {
    for(const suffix of process.platform==='win32'?['.exe','.cmd','.bat','']:['']) {
      const p=path.join(d,name+suffix);
      try {fs.accessSync(p,fs.constants.X_OK); if(fs.statSync(p).isFile()) return p;} catch {}
    }
  }
  return null;
}
export function diagnostics(root) {
  const provider=read(root,'install.json',{}).provider||'manual';
  const exe=locate(provider);
  const probe=exe && !/\.(cmd|bat)$/i.test(exe)?spawnSync(exe,['--version'],{encoding:'utf8',timeout:4000}):null;
  return {provider,executable:exe,probe:probe?.status===0?'passed':'unverified',authentication:'unknown',
    mode:exe&&['claude','codex'].includes(provider)&&process.platform==='linux'&&exists('/usr/bin/bwrap')?'managed candidate, run checks before use':'manual or file handoff'};
}
const skillPaths={claude:'.claude/skills/loopsail/SKILL.md',codex:'.agents/skills/loopsail/SKILL.md'};
function target(root,name,make=false) {
  ensure([...Object.values(bridges),...Object.values(skillPaths)].includes(name),'Unknown managed file.');
  let d=root;
  for(const part of name.split('/').slice(0,-1)){
    d=path.join(d,part);
    if(exists(d))ensure(fs.lstatSync(d).isDirectory(),'Unsafe installation path.');
    else if(make)fs.mkdirSync(d);
  }
  return regular(d,path.basename(name));
}
export async function install(root,cmd,o) {
  const prev=read(root,'install.json',{files:{}});
  ensure(prev&&typeof prev.files==='object'&&prev.files!==null,'Invalid installation manifest.');
  if(cmd==='uninstall'&&!o.yes&&!process.stdin.isTTY&&!o['dry-run'])throw new Error('Review uninstall --dry-run, then use --yes.');
  if(cmd==='install'&&!prev.provider&&!o['dry-run']) console.log(welcome);
  let provider=o.agent;
  if(cmd==='uninstall') provider='manual';
  else if(!provider) provider=await dialog((_,pick)=>pick('Which coding assistant should LoopSail configure here?',
    Object.entries(names).map(([k,v])=>[k,v+(locate(k)?' · detected':'')])));
  if(!provider) return console.log('Setup cancelled. Run loopsail '+cmd+' to try again.');
  ensure(Object.hasOwn(names,provider),'Choose '+Object.keys(names).join(', '));
  const content={};
  if(provider!=='manual'){
    content[bridges[provider]]=agreement;
    if(skillPaths[provider]) content[skillPaths[provider]]='---\nname: loopsail\ndescription: Start or resume the LoopSail project workflow, inspect status and guide the next approved task.\n---\n'+agreement;
  }
  const ops=[],files={};
  for(const name of new Set([...Object.keys(prev.files),...Object.keys(content)])){
    const p=target(root,name);
    const old=exists(p)?digest(fs.readFileSync(p)):null;
    const owned=old&&old===prev.files[name];
    const next=Object.hasOwn(content,name)?digest(content[name]):null;
    if(old&&!owned) {console.log('Preserve '+name+' (use loopsail instructions to merge)'); continue;}
    if(next)files[name]=next;
    if(next!==old) ops.push([name,next,old]);
  }
  console.log('Project '+root+'\nAssistant '+names[provider]);
  for(const [name,next,old] of ops) console.log((next?(old?'Update ':'Create '):'Remove ')+name);
  if(o['dry-run'])return;
  if(!o.yes && process.stdin.isTTY && !(await dialog(async ask=>/^y(es)?$/i.test(await ask('Apply configuration? [y/N]')))))return;
  for(const [name,next,old] of ops){
    const p=target(root,name,!!next);
    ensure((exists(p)?digest(fs.readFileSync(p)):null)===old,'File changed during setup.');
    if(!next)fs.unlinkSync(p);
    else if(old)atomic(p,content[name]);
    else fs.writeFileSync(p,content[name],{flag:'wx'});
  }
  if(cmd==='uninstall'){
    for(const f of ['install.json','roles.json'])fs.rmSync(regular(local(root),f),{force:true});
    console.log('Integration removed. Project records preserved.');return;
  }
  save(root,'install.json',{provider,files});
  save(root,'roles.json',roles);
  if(provider!=='manual'&&!locate(provider))console.log('CLI missing or custom. See docs/PROVIDERS.md for setup. Manual use is available.');
  console.log(workflowDir(root)?'Next: loopsail next':'Next: loopsail start');
}
