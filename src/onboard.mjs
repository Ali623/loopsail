import {welcome} from './guide.mjs';
import {dialog,heading,gold} from './terminal.mjs';
import {read,save,page,planningHandoff} from './project.mjs';
import {detect} from './stack.mjs';
import {create,result} from './workflow.mjs';
import {argv,ensure,string} from './util.mjs';
import {handoff,packet} from './context.mjs';
import {preview} from './visual.mjs';

const options={
 team:['solo','small-team','organization','community'],
 kind:['app','feature','bug','rescue','cleanup','release'],
 type:['web','api','cli','mobile','desktop','library','embedded','other'],
 mode:['guided','developer','autonomous'],
 repos:['single','multiple'],architecture:['modular','services','serverless','existing'],
 theme:['professional','minimal','dark','creative','reference'],
 data:['private','public','sensitive','unknown'],
 login:['required','none','external'],hosting:['later','local','managed','self-hosted'],
 review:['owner','peer','protected-branch'],ops:['later','backups','monitoring','both']
};
const labels={
 team:'Who will work on it?',kind:'What are we doing?',type:'What are you building?',
 mode:'How do you prefer to work?',repos:'How many repositories?',architecture:'How should the code be organized?',
 theme:'How should it look?',data:'What data will it use?',login:'Who can sign in? Choose none for public access.',
 hosting:'Where will it run?',review:'Who approves changes?',ops:'Which operations should we plan for?'
};
const names={solo:'Just me',modular:'One app with separate modules',existing:'Keep existing architecture',single:'Single repository',multiple:'Separate repositories',required:'Account required',guided:'Guide me through each stage',developer:'I will choose the tools',autonomous:'Continue after approval within limits'};
const friendly = {cli:'Command line',api:'API',web:'Web app',quick:'Quick setup',detail:'Custom setup','small-team':'Small team',auto:'Use suggestions'};
function readable(value) {
  if (Object.hasOwn(friendly,value)) return friendly[value];
  if (Object.hasOwn(names,value)) return names[value];
  return value.replaceAll('-',' ').replace(/^./, c=>c.toUpperCase());
}
const visual=t=>['web','mobile','desktop'].includes(t);
function guess(goal){
  const g=goal.toLowerCase();
  if(/\b(cli|script|terminal|csv)\b/.test(g))return 'cli';
  if(/\b(mobile|android|ios)\b/.test(g))return 'mobile';
  if(/\b(api|backend)\b/.test(g)&&!/\b(web|frontend|app)\b/.test(g))return 'api';
  return 'web';
}
function recommendation(key,a,det){
  if(key==='type')return [guess(a.goal),'Based on your description. Choose another option if needed.'];
  if(key==='architecture')return det.stack.length?['existing','Keep the tools and layout already present.']:['modular','A single build keeps the first release simple.'];
  if(key==='repos')return ['single','One change can update both sides of a contract. Components can still deploy separately.'];
  if(key==='review'&&a.team!=='solo')return ['peer','A teammate can review changes before merge.'];
  if(key==='login'&&a.data!=='public')return ['required','Limit access to private records.'];
  return [options[key][0],''];
}
async function collect(root,det){
  return dialog(async (ask,pick)=>{
    let a=read(root,'answers.json',{}), step=0;
    let resume=true;
    while(true){
      const keys=a.route==='quick'?['goal','team','route','type','data','check','finish']:['goal','team','route','workflow','kind','type','mode','data',...(['web','api','mobile'].includes(a.type)?['login']:[]),
        ...(visual(a.type)?['theme']:[]),'details',...(a.details==='custom'?['repos','architecture','stack','features','hosting','ops','budget']:[]),
        ...(a.team&&a.team!=='solo'?['review']:[]),'check','finish'];
      const k=keys[step];
      if(resume&&a[k]!==undefined&&k!=='finish'){step++;continue;}
      if(resume && step) console.log('  Resuming from your saved answers.');
      resume=false;
      const section=k==='finish'?'Review choices':step<3?'Project brief':a.route==='quick'?'Quick setup':'Custom setup';
      console.log(heading(section, 'Step '+(step+1)+(a.route==='quick'?' of '+keys.length:'')));
      let value;
      if(k==='workflow')value=await pick('Optional evidence workflow', [['standard','Standard'],['bug','Bug fix'],['feature','Feature'],['refactor','Refactor']],'',true);
      else if(k==='route')value=await pick('How much setup would you like?', [['quick','Recommend a starting plan'],['detail','Choose individual settings']],'',true,a.route==='detail'?1:0);
      else if(k==='finish'){
        console.log('');
        for(const key of keys.slice(0,-1)){
          const answer=a[key];
          console.log('  '+gold(readable(key).padEnd(16))+(answer ? (options[key] || ['route','details'].includes(key) ? readable(answer):answer) : key==='check'?'Manual verification':'Use suggested settings'));
        }
        value=await pick('Prepare this plan?', [['plan','Create plan for approval'],['restart','Review from beginning']],'',true);
        if(value==='plan')return a;
        if(value==='restart'){step=0;continue;}
      } else if(k==='details')value=await pick('Technical decisions',[['auto','Recommend for me'],['custom','Choose architecture, tools and hosting']],'The plan explains the defaults. You can revise them.',true,a.details==='custom'?1:0);
      else if(k==='features') {
        const choices=['search','export','notifications','roles','payments','uploads'];
        console.log(choices.map((v,i)=>(i+1)+' '+v).join(' · '));
        value=await ask('Features, comma-separated numbers [none]   b back   q save and quit');
        if(!['b','q',''].includes(value)){
          const selected=value.split(',').map(n=>choices[Number(n)-1]);
          if(selected.some(x=>!x))continue;
          value=selected.join(', ');
        }
      } else if(options[k]){
        const [first,why]=recommendation(k,a,det);
        const items=[...new Set([first,...options[k]])];
        value=await pick(labels[k],items.map(v=>[v,readable(v)]),why,true,Math.max(0,items.indexOf(a[k])));
      } else {
        const q={goal:'What would you like to build or change?',stack:'Language or framework',budget:'Monthly hosting limit, if any',check:'Trusted test command. Leave blank for manual checks'}[k];
        const def=k==='check'?'':a[k]||'';
        if(k==='check' && (a.check||det.suggestions[0])) console.log('Enter a trusted command to use it. Suggested: '+(a.check||det.suggestions[0].join(' ')));
        console.log('  '+q);
        if(k==='goal') console.log('  Example: Track shared expenses and export a monthly CSV.');
        console.log('  '+(step?'b back   ':'')+'q save and quit');
        value=await ask(def?'['+def+']':'')||def||'';
        if(k==='goal'&&!value){console.log('  Enter a short goal to continue.');continue;}
      }
      if(value===null||value==='q'){save(root,'answers.json',a);return null;}
      if(value==='back'||value==='b'){step=Math.max(step-1,0);continue;}
      if(value!==a[k]) for(const later of keys.slice(step+1)) delete a[later];
      a[k]=value;
      save(root,'answers.json',a);step++;
    }
  });
}
export async function onboard(store,goal,o){
  const root=store.root, det=detect(root);
  ensure(!store.present(),'Use loopsail next to resume, or loopsail new after completion.');
  const provider=read(root,'install.json')?.provider;
  const saved=read(root,'answers.json');
  if(!provider && !saved) console.log(welcome);
  const preset=Object.keys(o).some(k=>!['project','check','stack','questionnaire','workflow'].includes(k));
  if(provider && provider!=='manual' && !o.questionnaire && !preset && (goal || !saved)) {
    const instructions=planningHandoff(root,Boolean(goal));
    ensure(!o.workflow || goal,'Provide a goal with --workflow, or choose it on the first planning submission.');
    if(goal) {
      const state=create(goal,o.stack||det.stack.join(', ')||'To be decided',o.check||[],true,o.workflow);
      state.assistantPlanning=true;
      store.init(state);
    } else ensure(!o.check && !o.stack,'Give a goal with --check or --stack.');
    return console.log(instructions);
  }
  const input=goal?{...o,goal}:await collect(root,det);
  if(!input)return console.log('Answers saved. Next: loopsail start');
  const a={goal:string(input.goal,'Goal')};
  for(const [k,keys] of Object.entries(options)){
    if(k==='theme'&&!visual(a.type)||k==='login'&&!['web','mobile','api'].includes(a.type))continue;
    a[k]=input[k]|| (k==='kind'&&det.stack.length?'feature':k==='data'?'unknown':recommendation(k,a,det)[0]);
    ensure(keys.includes(a[k]),'Choose '+k+' from '+keys.join(', '));
  }
  if(a.data==='sensitive'&&a.login==='none')throw new Error('Sensitive records need access controls. Choose required or external.');
  a.features=input.features||'Core use case only';
  a.budget=input.budget||'Confirm before paid services';
  const stacks={web:'HTML, CSS, JS and Node.js API',cli:'Python standard library',api:'Node.js HTTP API',mobile:'Flutter',desktop:'Python Tk',embedded:'C'};
  a.stack=input.stack||det.stack.join(', ')||stacks[a.type]||'Choose tools for this target';
  const checks=Array.isArray(input.check)?input.check:input.check?[input.check]:[];
  if(a.type==='web'&&a.login==='none'&&a.data==='unknown')a.data='public';
  const state=create(a.goal,a.stack,checks.map(argv),true,o.workflow??(input.route==='detail' && input.workflow!=='standard'?input.workflow:undefined));
  state.profile=a;
  const criteria=[a.goal,'Prove the primary outcome and one failure case with repeatable checks.'];
  if(a.login&&a.login!=='none')criteria.push('Verify sign-in and that two accounts cannot read each other’s records.');
  if(a.theme)criteria.push('Review the '+a.theme+' interface at narrow and wide sizes and with keyboard navigation.');
  result(state,{summary:a.goal,criteria},'questionnaire');
  const tasks=[];
  function task(role,title,acceptance){tasks.push({role,title,acceptance});}
  const actions={bug:'Reproduce the bug and add a failing regression test',rescue:'Map existing failures and agree a recovery baseline',cleanup:'Identify unnecessary code and record behavior before cleanup',release:'Check environment and release requirements'};
  if(actions[a.kind])state.notes.push({question:null,message:actions[a.kind]+' before making changes.'});
  if(a.type==='web'&&['feature','app'].includes(a.kind))task('backend','Implement the data and API contract for '+a.goal.slice(0,200),'Validate inputs and enforce agreed read and write permissions. Supply API tests.');
  task(a.theme?'frontend':a.type==='api'?'backend':'developer',(actions[a.kind]?actions[a.kind]+' · ':'').concat(a.goal).slice(0,450),criteria.join(' ').slice(0,1900));
  if(a.hosting!=='later')task('operations','Prepare '+a.hosting+' deployment','Document independent artifacts, configuration, rollback and health checks.');
  const reason=det.stack.length?'Preserve existing tooling when compatible.':'Use the smallest stack that fits the requested outcome.';
  const design=[a.stack+'. '+reason, a.architecture+' architecture, '+a.repos+' repository layout. '+(a.repos==='single'?'Coordinate contract changes in one tree.':'Pin compatible contract revisions across components.'),
    'Design: '+(a.theme||'no interface')+'. Work together: '+a.team+' / '+a.review+' review. Mode: '+a.mode+'.','Scope: '+a.features+'. Data: '+a.data+'. Login: '+(a.login||'local')+'.',
    'Delivery: '+a.hosting+'. Operations: '+a.ops+'. Budget: '+a.budget+'.'].join('\n');
  if(state.policy?.kind==='feature')for(const task of tasks)task.criteria=criteria.map((_,i)=>i+1);
  result(state,{design,tasks,boundary:criteria[1]},'questionnaire');
  if(a.theme) console.log('Open the static design sample before approval: '+page(root,'preview.html',preview(a.theme,a.goal)));
  store.init(state);
  console.log(handoff(packet(state),root));
}
