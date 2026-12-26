import {adapter,managedLocation} from './adapters.mjs';
import {assistantCommands,legacyCommands} from './assistant-commands.mjs';
import {planningInstructions} from './planning.mjs';
import {welcome} from './guide.mjs';
import {workflowDir} from './store.mjs';
import fs from 'node:fs';
import path from 'node:path';
import {dialog, heading, good, gold} from './terminal.mjs';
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
    mode:managedLocation(exe)&&adapter(provider)&&process.platform==='linux'&&exists('/usr/bin/bwrap')?'managed candidate, run checks before use':'manual or file handoff'};
}
const commandFiles=[...Object.values(assistantCommands),...Object.values(legacyCommands)].map(command=>command.file);
function target(root,name,make=false) {
  ensure([...Object.values(bridges),...commandFiles].includes(name),'Unknown managed file.');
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
  else if(!provider) {
    console.log(heading('Project setup','01 / Assistant').trimStart()+'\n  '+root);
    const items=Object.entries(names).map(([key,label])=>[key,(label.padEnd(20)+
      (key==='manual'?'No AI account needed':locate(key)?'Detected':'')).trimEnd()]);
    provider=await dialog((_,pick)=>pick('How would you like to work?',items,'',false,
      Math.max(0,items.findIndex(([key])=>key===prev.provider))));
  }
  if(!provider) return console.log('Setup cancelled. Run loopsail '+cmd+' to try again.');
  ensure(Object.hasOwn(names,provider),'Choose '+Object.keys(names).join(', '));
  const content={};
  if(provider!=='manual'){
    content[bridges[provider]]=agreement;
  }
  for(const command of [assistantCommands[provider],legacyCommands[provider]]) {
    if(command) content[command.file]=command.body;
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
  console.log(heading('Review settings','02 / Confirm'));
  console.log('  Folder      '+root+'\n  Assistant   '+names[provider]);
  if(!ops.length) console.log('  No instruction files will change.');
  for(const [name,next,old] of ops) console.log('  '+gold((next?(old?'Update ':'Create '):'Remove '))+name);
  if(o['dry-run'])return;
  if(!o.yes && process.stdin.isTTY && !(await dialog(async ask=>/^y(es)?$/i.test(await ask('Apply these changes? [y/N]'))))) {
    console.log('  Cancelled. No settings changed.');
    return;
  }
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
  console.log('  '+good('Setup complete')+'  /  '+names[provider]);
  if(!o.continueSetup) {
    if(workflowDir(root)) {
      const prefix=assistantPrefix(root);
      console.log(prefix?'Next: reopen the assistant and enter '+prefix:'Next: loopsail next');
    }
    else if(provider==='manual' || read(root,'answers.json')) console.log('Next: loopsail start');
    else console.log(planningHandoff(root));
  }
  return true;
}

export function assistantPrefix(root) {
  const {provider,files}=read(root,'install.json',{});
  const command=assistantCommands[provider];
  return command && installed(root,files,command.file,command.body) ? command.invoke : null;
}

function installed(root, files, file, expected) {
  if(!file || !files?.[file]) return false;
  const p=target(root,file);
  if (!exists(p)) return false;
  const body=fs.readFileSync(p,'utf8');
  return digest(body)===files[file] && (expected ? body===expected : body.includes(planningInstructions));
}

export function planningHandoff(root, resume=false) {
  const {provider,files}=read(root,'install.json',{});
  ensure(Object.hasOwn(names,provider) && provider!=='manual','Select an assistant with loopsail configure.');
  const lines=[heading('Plan with '+names[provider]),'  Open '+names[provider]+' in '+root];
  const command=assistantCommands[provider] ?? legacyCommands[provider];
  if(command) lines.push('  Launch from this folder: '+provider);
  if(command && installed(root,files,command.file,command.body)) {
    lines.push('  In the assistant, enter '+gold(command.invoke+(provider==='aider'?'':' start')));
    if(provider==='aider') lines.push('  In a separate terminal, run loopsail planning and share the request in ask mode.');
  } else if(installed(root,files,bridges[provider])) {
    lines.push('  Ask: Read '+bridges[provider]+' and start LoopSail planning with me.');
  } else {
    lines.push('  Run loopsail configure to refresh owned files. If instructions conflict, share the planning section from loopsail instructions.');
  }
  if(resume) lines.push('  Continue from the saved goal and feedback. Review the plan with loopsail next.');
  else lines.push('  Follow the suggested action after each step. Open the dashboard with the skill name alone.',
    '  For the offline questionnaire, run loopsail start --questionnaire.');
  return lines.join('\n');
}
