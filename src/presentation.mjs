import {progress} from './guide.mjs';

export function dashboardText(info,s,branch) {
  const lines=['LoopSail  /  '+(s?.goal??'New project')];
  if(info.window) lines.push('Mode  '+info.window.mode+'  |  '+(info.window.stopped??'Starting revision '+info.window.from));
  if(s) {
    lines.push(progress(s.stage),'Stage  '+s.stage+'  |  Revision '+info.revision);
    if(info.workflow)lines.push('Workflow  '+info.workflow);
    const total=s.tasks.length;
    if(total) {
      const completed=s.tasks.filter(t=>t.done).length;
      const filled=Math.floor(10*completed/total);
      lines.push('Stories  ['+'#'.repeat(filled)+'-'.repeat(10-filled)+'] '+completed+'/'+total);
      if(!['confirm','ready','plan','final'].includes(s.stage)) {
        const task=s.tasks[s.index];
        lines.push('Current story '+(s.index+1)+'  '+task.title,'Acceptance  '+task.acceptance);
      }
    }
    if(s.blocker) lines.push('Question  '+s.blocker);
    if(s.feedback) lines.push('Feedback  '+s.feedback.message);
    for(const issue of info.issues ?? []) lines.push(issue.reason+' '+issue.action);
    if(s.managed) lines.push('Managed cycle. Use the existing runner for implementation and checks.');
    if(s.verification) lines.push(s.verification.manual?'Manual evidence recorded':'Last automated checks passed');
  }
  const [first,...rest]=info.suggestions;
  lines.push('',branch,'','Recommended  '+first.command+'  -  '+first.description);
  for(const item of rest) lines.push('  '+item.command+(info.action==='help'?'  -  '+item.description:''));
  return lines.join('\n');
}
