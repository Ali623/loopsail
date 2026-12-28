import {ensure,string,count,fingerprint} from './util.mjs';
import {cases,identity,mode,pendingBug,preservation} from './policy.mjs';
import {testManifest} from './manifests.mjs';
import {fileRole} from './stack.mjs';
import {output} from './guard.mjs';
import {checkBaseline} from './protection.mjs';
import {gitState} from './worktree.mjs';
import {checks} from './process.mjs';
import {confinedChecks} from './managed.mjs';
import {outcome} from './comparison.mjs';
import {record} from './workflow.mjs';

function branch(root) {
  const {status,branch,head}=gitState(root);
  return JSON.stringify([status==='unknown',branch,head]);
}

export function approveWorkflow(root,s,o) {
  const p=s.policy;
  ensure(p?.kind==='bug'||![o.steps,o.observed,o.expected,o.scope,o.criterion].some(v=>v!==undefined),
    'Defect details and test scope require --workflow bug.');
  if(!p)return;
  checkBaseline(root,s);
  p.environment=mode(s);
  if(p.kind==='bug') {
    ensure(o.criterion?.length===1,'Link the defect with --criterion N.');
    p.criterion=count(o.criterion[0],'Criterion',1,s.brief.criteria.length);
    for(const key of ['steps','expected','observed'])p[key]=string(o[key],'--'+key,2000);
    p.scope=o.scope??[];
    for(const file of p.scope) {
      output(root,file);
      ensure(fileRole(file)==='test' && !/^independent-tests(\/|$)/i.test(file),
        'Approve exact editable test files only. Keep independent-tests under owner control.');
    }
    p.branch=branch(root);
    p.before=fingerprint(root,{omit:p.scope});
  }
  if(p.kind==='refactor') {
    ensure(s.baseline,'Capture the behavior to preserve with loopsail baseline.');
    ensure(s.baseline.tree.revision===fingerprint(root),'Source changed. Capture a fresh baseline before approval.');
    ensure(s.baseline.manual || s.baseline.environment===p.environment,'Capture a baseline in the selected environment.');
    Object.assign(p,preservation(s.baseline));
    p.manifest=testManifest(root,s);
  }
  p.approved=s.history.length+1;
}

export async function reproduce(store,s,o,timeout) {
  const {root}=store, p=s.policy;
  const renewal=p?.kind==='bug' && p.reproduction && ['build','fix','check'].includes(s.stage);
  ensure(!s.blocker && p?.approved && (renewal || (pendingBug(s) && s.stage==='build')),
    'Approve a bug workflow first. For renewed evidence reopen and restore the original pre-fix state yourself.');
  ensure(o.revision===String(s.history.length),'Use --revision N from loopsail next --json.');
  const manual=o.manual===undefined?null:string(o.manual,'Manual observation');
  ensure(!manual || (!o.baseline && !o.case && !o['check-number'] && !s.managed),
    'Record manual observations separately in guided mode.');
  const id=manual?null:string(o.case,'--case',120);
  ensure(!id || /^[a-zA-Z0-9._/-]+$/.test(id),'Invalid case ID.');
  const n=manual?null:count(o['check-number'],'--check-number',1,s.checks.length);
  const command=n && identity(s.checks[n-1]);
  if(renewal)ensure(!manual && (p.reproduction.manual || (p.reproduction.id===id && p.reproduction.command===command)),
    'Renew evidence with the same case ID and command.');
  ensure(!command || s.checks.filter(c=>identity(c)===command).length===1,'Select an unambiguous command.');
  checkBaseline(root,s);
  const revision=fingerprint(root);
  ensure(mode(s)===p.environment && branch(root)===p.branch && fingerprint(root,{omit:p.scope})===p.before,
    'Starting point changed outside approved tests. Preserve your edits and restore the approved source and branch before retrying.');
  const manifest=testManifest(root,s);
  const files=new Map(s.testManifests[manifest].files);
  for(const file of p.scope) {
    output(root,file);
    ensure(files.has(file),'Prepare the approved test file first. '+file);
  }
  ensure(manual || files.size,'Use a recognized test file or record a manual reproduction.');
  let row;
  if(o.baseline) {
    const b=s.baseline;
    ensure(b && b.tree.revision===revision && b.environment===p.environment,
      'The original baseline must match the source and environment.');
    row=b.commands[n-1];
  } else if(!manual) {
    const commands=[s.checks[n-1]];
    const runs=s.managed?await confinedChecks(root,commands,timeout):await checks(root,commands,timeout,()=>{});
    row=outcome(commands,runs,p.environment).commands[0];
  }
  checkBaseline(root,s);
  const matches=row?cases(row).filter(c=>c.id===id):[];
  const matched=Boolean(row && row.id===command && row.status==='failed' && !row.invalid &&
    ['exit 1','reported test failures'].includes(row.reason) && matches.length===1 &&
    matches[0].status==='failed' && matches[0].criteria.includes(p.criterion) &&
    fingerprint(root)===revision && branch(root)===p.branch);
  const attempt={cycle:s.cycle,criterion:p.criterion,id,command,environment:p.environment,
    revision,manifest,manual,baseline:!!o.baseline,matched,result:row};
  const accepted=manual || matched;
  if(accepted){p.reproduction=attempt;delete p.issue;}
  record(s,accepted?'reproduced':'reproduction-mismatch',manual?'Manual observation':
    matched?'Expected failure recorded.':'No matching failure.',{attempt});
  store.save(s);
  return {matched,manual:!!manual,failed:row?.status==='failed',reason:row?.reason,revision:s.history.length,
    next:accepted?'Implement the fix and keep the reviewed tests. See loopsail next.':
      'Inspect the command, case ID, criterion and source. Request a fresh attempt with the new revision.'};
}
