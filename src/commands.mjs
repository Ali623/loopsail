import {requireKnown,beforeWork} from './policy.mjs';
import {baseline,comparisonReport} from './baseline.mjs';
import {overview} from './inspection.mjs';
import {hostSwitch,requireHost} from './execution.mjs';
import {focus} from './focus.mjs';
import {protect,checkBaseline} from './protection.mjs';
import {inspectGate} from './verification.mjs';
import {changes} from './changes.mjs';
import {preserveRegressionChecks} from './workflow.mjs';
import {planning,pendingPlan} from './planning.mjs';
import {branchGuide} from './branch.mjs';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {argv,ensure,Stop,count,fingerprint} from './util.mjs';
import {Store} from './store.mjs';
import {install,diagnostics,read,page} from './project.mjs';
import {onboard} from './onboard.mjs';
import {preview,dashboard} from './visual.mjs';
import {restoreStage,stage,team,workspace,share} from './team.mjs';
import {scan,displayScan} from './quality.mjs';
import {inventory,recover,applyFiles} from './guard.mjs';
import {managed,managedWorker} from './managed.mjs';
import {make} from './recipes.mjs';
import {checks} from './process.mjs';
import {record,reopen} from './workflow.mjs';

export const routes={
 install:['agent','yes','dry-run'],configure:['agent','yes','dry-run'],uninstall:['yes','dry-run'],doctor:['json'],
 baseline:['check','manual','scope','revision','yes','managed','timeout'],execution:['yes','revision'],planning:['workflow'],start:['workflow','questionnaire','team','kind','type','mode','repos','architecture','theme','data','login','hosting','review','ops','features','budget','stack','check'],
 preview:[],decision:[],protect:['yes','revision'],gate:['strict'],changes:['scope','yes'],context:['json','scope','max-bytes','source','yes','refresh'],clean:['json','apply','yes','check','timeout','scope'],audit:['json'],rescue:['json','check','timeout','scope'],dashboard:[],
 create:[],benchmark:['json'],recover:['yes'],rollback:['yes'],apply:['scope','yes'],run:['focus','max-bytes','agent','reviewer','worker','scope','check','max-fixes','max-steps','timeout'],
 monitor:[],team:['id','owner'],workspace:['path','id','contract'],deploy:['yes'],'restore-stage':['yes'],share:[],alert:[],plan:[],review:[],sync:[],unlock:['yes']
};
const guidedOptions=['revision','mode','from'];
export const allowed = { ...routes,
  init: ['workflow','existing','stack','check','auto','pause-plan','agent','driver','reviewer','review-driver','max-steps','max-fixes','timeout'],
  auto: ['agent','driver','reviewer','review-driver','max-steps','max-fixes','timeout','check'],
  reproduce:['revision','manual','case','check-number','baseline','timeout'],
  new: ['workflow','pause-plan'], done: ['map','boundary','criterion','task',...guidedOptions], check: ['check','manual','timeout',...guidedOptions], verify: ['timeout','revision'],
  assistant: ['json','from'], demo: ['lang'], next: ['json'], handoff: ['json'], status: ['json'], report: ['json','compare','summary','public-goal'], detect: ['json'],
  prompt: [], instructions: [], connect: [], note: [], answer: ['revision'], approve: ['revision','criterion','steps','expected','observed','scope'], revise: ['revision'], reopen: ['revision','task','yes'], fix: guidedOptions, submit: [],
};

const out=obj=>console.log(JSON.stringify(obj,null,2));
const max=(o,k,d,low,high)=>count(o[k]??d,k,low,high);
export async function extended(root,cmd,value,extra,o){
  const timeout=max(o,'timeout',300,1,3600);
  ensure(!extra||cmd==='create','Unexpected argument.');
  if(['install','configure','start'].includes(cmd)&&!o['dry-run'])fs.mkdirSync(root,{recursive:true});
  if(!['recover','context','dashboard','doctor','unlock','benchmark','create'].includes(cmd)&&read(root,'transaction.json')?.active)
    throw new Stop('Recover the interrupted edit with loopsail recover --yes.');
  if(cmd==='benchmark'){
    const temp=fs.mkdtempSync(path.join(os.tmpdir(),'loopsail-benchmark-'));
    const rows=[];
    try{
      for(const k of ['ledger','queue','hours']){
        const start=Date.now();
        const s=await make(k,path.join(temp,k),()=>{});
        rows.push({example:k,stage:s.stage,milliseconds:Date.now()-start,repairs:s.tasks.reduce((n,t)=>n+t.fixes,0),
          checks:s.history.filter(e=>e.results).length,agent:'scripted'});
      }
    }finally{fs.rmSync(temp,{recursive:true,force:true});}
    return out(rows);
  }
  if(cmd==='create'){
    ensure(value&&extra,'Use loopsail create ledger ./project (or queue, hours).');
    return make(value,path.resolve(root,extra));
  }
  if(['install','configure','uninstall'].includes(cmd))return install(root,cmd,o);
  if(cmd==='doctor')return out(diagnostics(root));
  if(cmd==='team')return out(team(root,value,o));
  if(cmd==='workspace'||cmd==='sync')return out(workspace(root,cmd==='sync'?'status':value,o));
  if(cmd==='changes')return out(changes(root,o.scope,o.yes));
  if(cmd==='context'){
    if(o.scope || o.source || o.yes || o.refresh || o['max-bytes']!==undefined){
      ensure(!o.source || o.json,'Source output requires --scope PATH --source --json.');
      const view=focus(root,o);
      if(o.json)return out(view);
      console.log('Focused context | '+view.bytes+' of '+view.limit+' bytes | '+view.files.length+' files');
      for(const file of view.files)console.log(file.path+(file.via?' (from '+file.via+')':''));
      console.log('Omitted by limits: '+view.omitted+' | Unresolved imports: '+view.unresolved+
        ' | Excluded entries: '+view.excluded);
      return console.log('Scanned: '+view.index.scanned+' | Reused: '+view.index.reused+
        (view.index.saved?' | Index saved':''));
    }
    const tree=inventory(root);
    if(o.json)return out(tree);
    return console.log(tree.files.length+' text files read · '+tree.bytes+' bytes · '+tree.omitted.length+' exclusions · '+tree.issues.length+' warnings\n'+tree.revision+'\n'+tree.files.map(f=>f.path).join('\n'));
  }
  if(['clean','audit','rescue'].includes(cmd)){
    if(o.apply || (cmd==='rescue' && o.check)) {
      const project=new Store(root);
      if(project.present()) {
        const state=project.load();
        requireKnown(state);
        if(o.apply && state.policy)beforeWork(state);
        requireHost(state);
      }
    }
    if(o.apply){
      ensure(o.yes&&o.check?.length,'Review clean first. To apply whitespace changes provide --yes and --check "trusted command".');
      ensure(o.scope?.length,'Select exact files or directories with --scope before applying cleanup.');
      ensure(!read(root,'transaction.json')?.active,'Recover interrupted work first.');
      const commands=o.check.map(argv);
      const verify=async()=> (await checks(root,commands,timeout,console.log)).every(r=>r.passed);
      ensure(await verify(),'Baseline failed. No cleanup applied.');
      const doc=scan(root,cmd,true,undefined,o.scope);
      if(doc.applied){
        let ok=false;
        try{ok=await verify();}finally{if(!ok)recover(root,true);}
        if(!ok)throw new Stop('Cleanup failed checks. Reverted owned edits.');
      }
      return console.log(displayScan(doc));
    }
    const doc=scan(root,cmd,false,cmd==='rescue' ? o.scope ?? [] : undefined);
    if(cmd==='rescue'){
      if(!o.json)console.log(overview(doc.inspection));
    }
    if(cmd==='rescue'&&o.check){
      doc.baseline=await checks(root,o.check.map(argv),timeout,()=>{});
      for(const check of doc.baseline.filter(r=>!r.passed)){
        doc.issues.unshift({severity:'block',path:check.command,rule:'baseline failed',action:check.reason+' '+check.output});
      }
    }
    if(doc.issues.some(f=>f.severity==='block'))process.exitCode=1;
    return o.json?out(doc):console.log(displayScan(doc));
  }
  const store=new Store(root);
  if(cmd==='baseline')return store.write(async s=>{
    const result=await baseline(store,s,value,o,timeout);
    if(result.failed)process.exitCode=1;
    return out(result);
  });
  if(cmd==='execution'){
    ensure(value==='host','Use loopsail execution host to preview the switch.');
    return store.write(s=>out(hostSwitch(store,s,o)));
  }
  if(cmd==='protect')return store.write(s=>out(protect(store,s,o)));
  if(cmd==='planning') return out(await planning(store,value,o.workflow));
  if(cmd==='unlock'){
    const st=fs.lstatSync(store.lock);
    ensure(st.isFile()&&o.yes,'Confirm removal of a stale local lock with --yes.');
    const pid=Number(fs.readFileSync(store.lock,'utf8'));
    ensure(Number.isSafeInteger(pid)&&pid>0,'Check the lock file manually.');
    try{process.kill(pid,0);throw new Error('Writer process still exists.');}catch(e){if(e.code!=='ESRCH')throw e;}
    fs.unlinkSync(store.lock);return console.log('Removed stale local lock.');
  }
  if(cmd==='preview'){
    const s=store.present()?store.load():null;
    const theme=value||s?.profile?.theme||'professional';
    const file=page(root,'preview.html',preview(theme,s?.goal||'Your project'));
    if(s?.stage==='confirm'&&s.profile)await store.write(current=>{
      ensure(current.stage==='confirm','Plan changed.');
      current.profile.theme=theme;
      current.design+='\nSelected visual direction: '+theme;
      record(current,'theme',theme);store.save(current);
    });
    return console.log('Open '+file);
  }
  if(cmd==='start')return onboard(store,value,o);
  if(cmd==='monitor'){
    ensure(value&&/^http:\/\/127\.0\.0\.1:\d{1,5}\/[a-zA-Z0-9_/-]*$/.test(value),'Supply an explicit local URL like http://127.0.0.1:4174/health');
    let ok=false;
    try{
      const response=await fetch(value,{redirect:'error',signal:AbortSignal.timeout(3000)});
      ok=response.ok;
      await response.body?.cancel();
    }catch{}
    if(!ok){process.exitCode=1;return extended(root,'alert','Review failed local health check at '+value,null,{});}
    return console.log('Healthy '+value);
  }
  if(['rollback','recover','apply'].includes(cmd)){
    function change(commit){
      if(cmd==='apply'){
        ensure(value,'Supply a JSON proposal with revision and files.');
        const doc=JSON.parse(fs.readFileSync(path.resolve(root,value),'utf8'));
        const paths=applyFiles(root,doc,o.scope,doc.revision,!o.yes,commit);
        return out({preview:!o.yes,paths,project:store.root,branchAdvice:branchGuide(store.root),
          next:o.yes?'Inspect the files in the project folder. For a build or repair, run loopsail done "Summary".':'Check the destination and branch, then repeat with --yes to write.'});
      }
      ensure(o.yes,'Confirm with --yes. Local changes are checked before restore.');
      return out({restored:recover(root,cmd==='rollback')});
    }
    if(!store.present())return change();
    return store.write(s=>{
      const commit=(paths,id)=>{
        if(['ready','review','final'].includes(s.stage))reopen(s,'Recheck after local restore or proposal.');
        if(id)s.appliedTransaction=id;
        record(s,cmd,'Operator requested '+cmd,{paths});
        store.save(s);
      };
      change(commit);
      if(o.yes && cmd!=='apply')commit();
    });
  }
  if(cmd==='run'){
    ensure(o.focus || o['max-bytes']===undefined,'Use --max-bytes with --focus PATH.');
    const chosen=read(root,'install.json',{}).provider;
    ensure(!chosen||!o.agent||chosen===o.agent,'Use loopsail configure to change provider.');
    ensure(!o.worker||!chosen||['manual','generic'].includes(chosen),'Use configure to select generic for a custom worker.');
    const provider=o.worker?'local':o.agent||chosen;
    return store.write(async s=>{
      if(s.policy?.approved)beforeWork({...s,managed:true});
      const reviewer=o.reviewer ? managedWorker(o.reviewer) : null;
      const worker=managedWorker(provider,o.worker?path.resolve(root,o.worker):null);
      ensure(!s.arrival || s.baseline,'Preview loopsail baseline first.');
      ensure(!pendingPlan(s),'Finish assistant planning and approve first. See loopsail next.');
      if(o.check){
        ensure(!['ready','review','final'].includes(s.stage),'Reopen before changing checks.');
        const proposed=o.check.map(argv);
        preserveRegressionChecks(s,proposed);
        s.checks=proposed;
        record(s,'checks-set',JSON.stringify(s.checks));
      }
      console.log(branchGuide(store.root,{cycle:s.cycle}));
      console.log('Approved files are written here. Managed checks run in an isolated copy.');
      await managed(store,s,{
        focus:o.focus, maxBytes:o['max-bytes'],
        provider, reviewer, reviewProvider:o.reviewer, scope:o.scope||[], worker, timeout,
        maxSteps:max(o,'max-steps',40,1,500), maxFixes:max(o,'max-fixes',3,0,30)
      });
      console.log('READY | See loopsail report');
      console.log(branchGuide(store.root,s));
    });
  }
  if(cmd==='alert')return store.write(s=>{
    ensure(value&&value.length<=1000,'Give a short sanitized alert description.');
    s.alerts??=[];
    if(!s.alerts.includes(value)){s.alerts.push(value);record(s,'alert',value);store.save(s);}
    return out(s.alerts);
  });
  if(cmd==='decision')return store.write(s=>{
    ensure(value?.trim() && value.length<=1000,'Give a project decision of 1 to 1000 characters.');
    s.decisions??=[];
    if(!s.decisions.includes(value.trim())){
      ensure(s.decisions.length<30,'Decision limit reached. Record further details in project documentation.');
      s.decisions.push(value.trim());
      record(s,'decision',value.trim());
      store.save(s);
    }
    return out(s.decisions);
  });
  if(cmd==='gate') {
    const result=await inspectGate(store,value,o.strict);
    if(!result.passed)process.exitCode=1;
    return out(result);
  }
  if(cmd==='restore-stage'||cmd==='deploy')return store.write(current=>{
    if(cmd==='deploy')checkBaseline(root,current);
    return out(cmd==='deploy'?stage(store,current,value,o):restoreStage(store.root,value,o.yes));
  });
  const s=store.load();
  if(cmd==='dashboard')return console.log('Open '+page(root,'report.html',dashboard(s,!!s.verification&&s.verification.fingerprint!==fingerprint(root),s.baseline?comparisonReport(root,s):null)));
  if(cmd==='plan' && s.planDetails) return out({...share(s),brief:s.brief,stack:s.stack,details:s.planDetails});
  if(['share','plan'].includes(cmd))return out(share(s));
  if(cmd==='review')return out({stage:s.stage,task:s.tasks[s.index],lastCheck:s.verification,alerts:s.alerts,inspection:scan(root,'rescue')});
  throw new Error('Unsupported command');
}
