import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {ensure,exists} from './util.mjs';
import {create} from './workflow.mjs';
import {applyFiles,inventory} from './guard.mjs';
import {Store} from './store.mjs';
import {auto} from './runner.mjs';
import {page} from './project.mjs';
import {dashboard} from './visual.mjs';

const python=process.platform==='win32'?'python':'python3';
const recipes={
  ledger:['Pocket Ledger','Run a browser expense ledger with per-account data and a separate API.','backend/server.mjs','cents<=0','cents<0','node start.mjs'],
  queue:['Queue','Reject blank tasks and allow tasks to be completed through an HTTP API.','api.mjs','!title.trim()','!title','node api.mjs'],
  hours:['Hours','Group CSV minutes by project and reject negative time.','hours.py','not raw_minutes.isdecimal()','False',python+' hours.py sample.csv']
};
export async function make(kind,dir,log=console.log){
  ensure(Object.hasOwn(recipes,kind),'Use create ledger, queue or hours followed by a fresh directory.');
  ensure(!exists(dir)||fs.lstatSync(dir).isDirectory()&&!fs.readdirSync(dir).length,'Choose a new or empty project folder.');
  fs.mkdirSync(dir,{recursive:true});
  const [name,goal,bad,good,broken,run]=recipes[kind];
  const base=fileURLToPath(new URL('../examples/'+kind+'/',import.meta.url));
  const sources=inventory(base,true).files;
  ensure(sources.some(f=>f.path===bad&&f.content.includes(good)),'Example sources incomplete.');
  const store=new Store(dir);
  const state=create(goal,kind==='hours'?'Python':'JavaScript',kind==='hours'?[[python,'-B','checks.py']]:[['node','checks.mjs']]);
  const tasks=[{title:'Build '+name,acceptance:goal,role:kind==='hours'?'developer':'backend'},
    {title:'Document first run',acceptance:'Supply a tested startup command and explain limits.'}];
  const worker={label:'offline recipe',async respond(p){
    if(p.stage==='brief')return {summary:goal,criteria:[goal,'Document the startup command and local project limits.']};
    if(p.stage==='plan')return {design:'Run a regression check, repair the known defect and review startup documentation.',tasks};
    if(p.stage==='review'){
      const all=inventory(dir).files;
      const expected=sources.filter(f=>p.taskNumber===2||f.path!=='README.md');
      const mismatch=expected.find(f=>!all.some(a=>a.path===f.path&&a.hash===f.hash));
      return mismatch?{verdict:'changes',summary:'Restore the complete reference '+mismatch.path+' including usage and limits.'}:{verdict:'pass',summary:'Reference contents verified across '+expected.length+' files. Checks passed.',evidence:[{criterion:p.taskNumber===2?2:1,detail:p.taskNumber===2?'README startup command and usage limits are covered by the local checks.':'Example behavior passes its automated checks.',check:1}]};
    }
    const now=inventory(dir);
    const files=sources.filter(f=>(f.path==='README.md')===(p.taskNumber===2)).map(f=>{
      let content=f.content;
      if(p.stage==='build'&&f.path===bad)content=content.replace(good,broken);
      if(p.stage==='build'&&f.path==='README.md')content='# '+name+'\n';
      return {path:f.path,base:now.files.find(a=>a.path===f.path)?.hash??null,content};
    });
    const changes=applyFiles(dir,{files},sources.map(f=>f.path),now.revision);
    return {summary:'Wrote '+changes.join(', ')};
  }};
  store.init(state);
  log('Offline recipe. Expect one failing check and one review request, then two repairs.');
  await store.write(s=>auto(store,s,{agent:worker,maxSteps:30,maxFixes:3,timeout:40,log}));
  const final=store.load();
  ensure(final.stage==='ready'&&final.history.some(e=>e.type==='check-failed')&&final.history.some(e=>e.type==='review-failed'),'Recipe did not complete as expected.');
  page(dir,'report.html',dashboard(final,false));
  log('READY | '+name+' | Open '+path.join(dir,'.loopsail-kit','report.html')+'\nFrom '+dir+' run '+run);
  return final;
}
