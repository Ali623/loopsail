import {digest,ensure,Stop,string} from './util.mjs';

export const workflows=['bug','feature','refactor'];
export function select(s,kind) {
  if(kind===undefined)return;
  ensure(workflows.includes(kind),'Choose --workflow bug, feature or refactor.');
  s.policy={version:1,kind,previousConfirm:s.confirm};
  s.confirm=true;
}

export const pendingBug=s=>s.policy?.kind==='bug' && !s.policy.reproduction;
export const identity=argv=>digest(JSON.stringify(argv));
export const cases=row=>(row.tests??[]).flatMap(t=>t.cases??[]);
export const mode=s=>s.managed?'managed':'host';
export const guidance={
  bug:'Approve with --criterion N --observed "problem" --expected "outcome" --steps "how to reproduce". Add --scope FILE for each permitted test edit. Reproduce before implementation.',
  feature:'Map every criterion to tasks. Include a failure or boundary case.',
  refactor:'Capture observable behavior with loopsail baseline. Preserve each passing case and its test definition.'
};

export function unsupported(s) {
  if(s.policy!==undefined && (s.policy?.version!==1 || !workflows.includes(s.policy?.kind)))
    return {code:'unsupported-policy',reason:'Unsupported workflow policy.',action:'Upgrade LoopSail before making changes.'};
}

export function requireKnown(s) {
  const issue=unsupported(s);
  if(issue)throw new Stop(issue.reason+' '+issue.action);
}

export function pending(s) {
  if(!s.policy || s.blocker)return;
  if(s.stage==='confirm' && s.policy.kind==='refactor' && !s.baseline)return {code:'baseline-needed',reason:'Record the behavior to preserve before approval.',action:'loopsail baseline'};
  if(s.stage==='build' && pendingBug(s))return {code:'reproduction-needed',task:s.tasks[s.index].id,
    criterion:'C'+s.cycle+'-R'+s.policy.criterion,reason:'Reproduce the observed failure before implementation.',
    action:'loopsail reproduce --revision '+s.history.length+(s.checks.length?' --check-number 1 --case ID'+(s.baseline?' [--baseline]':'')+(s.managed?'':' (or use --manual "observation")'):' --manual "observation"')};
}

export function beforeWork(s,paths=[]) {
  requireKnown(s);
  if(!s.policy)return;
  ensure(['build','fix','check','review','final','ready'].includes(s.stage) && s.policy.approved,
    'Review and approve the workflow with loopsail approve first.');
  ensure(s.policy.environment===mode(s),'Use the approved execution environment.');
  if(pendingBug(s)) {
    if(paths.length && paths.every(p=>s.policy.scope.includes(p)))return;
    throw new Stop('Only approved test files may change. Run loopsail reproduce before implementation.');
  }
}

export function proofIssue(s,results,manifest) {
  const p=s.policy;
  if(!p?.approved)return;
  const r=p.reproduction;
  if(r?.manual)return;
  const protectedCases=r?[r]:p.protectedCases;
  if(!protectedCases?.length)return;
  const issue={task:s.tasks[s.index].id,action:'Restore the reviewed tests and rerun checks. Use loopsail reopen if already reviewed.'};
  const old=s.testManifests?.[r?.manifest??p.manifest], current=s.testManifests?.[manifest];
  const files=new Map(current?.files);
  if(!old || !current || old.baseline!==current.baseline || old.files.some(([file,hash])=>files.get(file)!==hash))
    return {...issue,code:'definition-changed',reason:'Reviewed test definitions changed or disappeared.',
      action:r?'Restore the reviewed tests or preserve your work and rerun loopsail reproduce on the original pre-fix source.':issue.action};
  if(results===undefined)return;
  for(const item of protectedCases) {
    const rows=results.filter(row=>row.argv && identity(row.argv)===item.command);
    const matches=rows.length===1 && rows[0].passed ? cases(rows[0]).filter(c=>c.id===item.id) : [];
    if(mode(s)!==p.environment || matches.length!==1 || matches[0].status!=='passed' ||
      (r && !matches[0].criteria.includes(p.criterion)))
      return {...issue,code:'case-required',reason:'Expected passing case '+item.id+' in the approved command and environment.'};
  }
}

export function policyIssues(s) {
  const issue=unsupported(s)??pending(s)??s.policy?.issue;
  if(issue)return [issue];
  if(!s.policy)return [];
  if(s.stage==='confirm' && s.policy.kind==='refactor' && s.baseline && preservation(s.baseline).limited)
    return [{code:'limited-comparison',advisory:true,reason:'Baseline lacks unambiguous case results. Automated preservation will be blocked.',action:'Capture a baseline with unique v2 case IDs.'}];
  if(s.stage==='ready') {
    if(!s.policy.approved || pendingBug(s) || (s.policy.kind==='refactor' && !s.policy.protectedCases))
      return [{code:'policy-incomplete',reason:'Missing required workflow evidence.',action:'Inspect the approval record and restore the saved workflow.'}];
    if(s.policy.reproduction?.manual || s.policy.limited)
      return [{code:'manual-workflow',reason:'Specific case evidence is unavailable.',action:'Use a fresh baseline with stable case IDs in a new cycle.'}];
    const missing=proofIssue(s,s.verification.results,s.verification.manifest);
    if(missing)return [missing];
  }
  return [];
}

export function featurePlan(s,tasks,response) {
  if(s.policy?.kind!=='feature')return;
  const covered=new Set();
  for(const [index,task] of tasks.entries()) {
    const ids=response.tasks[index].criteria;
    ensure(Array.isArray(ids) && ids.length && new Set(ids).size===ids.length &&
      ids.every(n=>Number.isInteger(n) && n>=1 && n<=s.brief.criteria.length),
      'Assign distinct criterion numbers to '+task.id+' with --map '+task.id+'=1,2 or tasks[].criteria.');
    task.criteria=[...ids];
    for(const n of ids)covered.add(n);
  }
  ensure(covered.size===s.brief.criteria.length,'Map every criterion to at least one task.');
  s.policy.boundary=string(response.boundary,'Failure or boundary case (--boundary)',1200);
}

export function reviewCriteria(s,seen) {
  if(s.policy?.kind!=='feature')return;
  const task=s.tasks[s.index];
  for(const n of seen)ensure(task.criteria.includes(n),'Review only criteria assigned to '+task.id+'.');
  for(const n of task.criteria) {
    if(s.tasks.slice(s.index+1).some(t=>t.criteria.includes(n)))continue;
    ensure(seen.has(n),'Finish C'+s.cycle+'-R'+n+' on '+task.id+' with --criterion "'+n+' observation".');
  }
}

export function preservation(baseline) {
  const protectedCases=[];
  let limited=false;
  for(const row of baseline.commands) {
    const entries=cases(row);
    if(row.invalid || baseline.commands.filter(r=>r.id===row.id).length!==1){limited=true;continue;}
    if(!entries.length || row.tests.some(t=>!t.cases))limited=true;
    for(const c of entries)if(c.status==='passed')protectedCases.push({command:row.id,id:c.id});
  }
  return {protectedCases,limited:limited || !protectedCases.length};
}
