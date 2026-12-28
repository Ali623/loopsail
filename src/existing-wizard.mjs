import fs from 'node:fs';
import {dialog} from './terminal.mjs';
import {snapshot,inspectProject,overview} from './inspection.mjs';
import {baseline} from './baseline.mjs';
import {Store} from './store.mjs';
import {create} from './workflow.mjs';
import {read,install,planningHandoff} from './project.mjs';
import {argv,display} from './util.mjs';
import {packet,handoff} from './context.mjs';

// Return false only when normal setup should continue.
export async function existingWizard(root) {
  if(!fs.existsSync(root) || !fs.readdirSync(root).some(n=>!['.git','.loopsail-kit'].includes(n)))return false;
  const arrival=snapshot(root);
  const info=inspectProject(root,[],arrival);
  console.log(overview(info));
  return dialog(async (ask,pick)=>{
    const choice=await pick('How would you like to start?',[
      ['change','Change this project'],['normal','Normal setup']
    ]);
    if(choice!=='change')return choice!=='normal';
    const goal=await ask('Describe the defect or change and the expected outcome');
    if(!goal || goal==='q')return true;
    const scope=await ask('Starting file or directory for local hints (optional)');
    if(scope==='q')return true;
    const options=scope?{scope:[scope]}:{};
    if(scope)console.log(overview(inspectProject(root,[scope],arrival)));
    for(const cmd of info.suggestions)console.log('Suggested only | '+display(cmd));
    const text=await ask('Trusted check command, or leave blank for manual observations');
    if(text==='q')return true;
    const commands=text?[argv(text)]:[];
    if(text) {
      const mode=await pick('Where should checks run?',[
        ['host','On this host with your permissions'],['managed','Managed Linux workspace with Bubblewrap']
      ]);
      if(!mode)return true;
      options.managed=mode==='managed';
    } else {
      options.manual=await ask('What did you observe before making changes?');
      if(!options.manual || options.manual==='q')return true;
    }
    const workflow=await pick('Optional evidence workflow',[['standard','Standard'],['bug','Bug fix'],['feature','Feature'],['refactor','Refactor']]);
    if(!workflow)return true;
    const s=create(goal,info.stack.join(', ')||'Existing project',commands,true,workflow==='standard'?undefined:workflow);
    console.log('Setup adds private .loopsail and .loopsail-kit records. Review any assistant instructions before installation.');
    if(!read(root,'install.json') && !await install(root,'install',{continueSetup:true}))return true;
    const provider=read(root,'install.json').provider;
    if(provider!=='manual' && !options.managed)s.assistantPlanning=true;
    s.arrival=arrival;
    const store=new Store(root);
    store.init(s);
    const preview=await store.write(current=>baseline(store,current,null,options,300));
    console.log('Baseline | '+preview.environment+' | '+(text?JSON.stringify(preview.commands):'observations only')+
      ' | '+preview.setup.changed.length+' eligible files changed during setup');
    if(!/^y(es)?$/i.test(await ask('Capture this baseline now? [y/N]'))) {
      console.log('No checks ran. Preview with loopsail baseline before planning.');
      return true;
    }
    const saved=await store.write(current=>baseline(store,current,null,{...options,yes:true,revision:preview.revision},300));
    if(saved.failed) {
      process.exitCode=1;
      console.log('Starting checks failed. Review them before approving work.');
    }
    const current=store.load();
    console.log(handoff(packet(current),root));
    if(current.assistantPlanning)console.log(planningHandoff(root,true));
    return true;
  });
}
