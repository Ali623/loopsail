import {argv,digest,ensure,Stop,string,fingerprint} from './util.mjs';
import {snapshot,inspectProject} from './inspection.mjs';
import {dirty,ensureWritable,stamp,gitState} from './worktree.mjs';
import {record} from './workflow.mjs';
import {checks} from './process.mjs';
import {confinedChecks} from './managed.mjs';
import {requiresIsolation} from './execution.mjs';
import {checkBaseline} from './protection.mjs';
import {outcome,planningFacts,compare,summary} from './comparison.mjs';


export function delta(before,after,protectedPaths=[]) {
  const prior=new Map(before.files), changed=[];
  for(const [name,hash] of after.files) {
    if(prior.get(name)!==hash) changed.push(name);
    prior.delete(name);
  }
  for(const name of prior.keys())changed.push(name);
  const protectedSet=new Set(protectedPaths);
  return {changed,overlap:changed.filter(key=>protectedSet.has(key)),
    branchChanged:before.git.branch!==after.git.branch || before.git.head!==after.git.head,
    gitChanged:before.git.index!==after.git.index || before.git.status!==after.git.status,
    sourceChanged:before.revision!==after.revision};
}

export function comparisonReport(root,state) {
  const b=state.baseline;
  const result=compare(b,state.latest);
  const current=b?snapshot(root):null;
  const changes=b?delta(b.tree,current,b.dirty):null;
  const stale=Boolean(state.latest && current && state.latest.revision!==current.revision);
  return {comparison:result,changes,setup:b?.setup,stale,summary:summary(state,result,changes,stale)};
}

export async function baseline(store,state,action,options,timeout) {
  const {root}=store;
  if(action==='allow' || action==='review') return authorize(store,state,action,options);
  ensure(!action,'Use baseline, baseline review or baseline allow --scope FILE.');
  ensure(['brief','plan','confirm'].includes(state.stage) && !state.blocker,
    'Capture before plan approval. Use loopsail report --compare for work in progress.');
  checkBaseline(root,state);
  const tree=snapshot(root);
  const arrival=state.arrival ?? tree;
  const info=inspectProject(root,options.scope,tree);
  const commands=options.check?.map(argv) ?? state.checks;
  const manual=options.manual===undefined ? null : string(options.manual,'Manual observation');
  ensure(!manual || !commands.length,'Manual observations cannot replace configured checks.');
  ensure(state.checks.every(c=>commands.some(n=>JSON.stringify(c)===JSON.stringify(n))),
    'Include all existing trusted checks.');
  const managed=requiresIsolation(state)||!!options.managed;
  ensure(!manual || !managed,'Managed execution requires automated checks.');
  const mode=manual?'manual':managed?'managed':'host';
  const revision=digest(JSON.stringify([state.history.length,stamp(tree),commands,mode,timeout,manual,options.scope]));
  const setup=delta(arrival,tree,dirty(arrival.git));
  if(!options.yes) return {revision,environment:mode,commands,manual,timeout,inspection:info,setup,
    replaces:!!state.baseline,next:!manual && !commands.length?
      'Preview again with --check "trusted command" or --manual "observed behavior".':
      'Review the environment and commands. Repeat the same arguments with --yes --revision '+revision};
  ensure(options.revision===revision,'Missing or stale baseline preview. Run loopsail baseline again with the same options.');
  ensure(manual || commands.length,'Choose an explicit --check or --manual observation.');
  ensure(stamp(tree)===stamp({revision:fingerprint(root),git:gitState(root)}),'Project changed during preview. Inspect again.');
  const results=manual ? [] : managed ? await confinedChecks(root,commands,timeout)
    : await checks(root,commands,timeout,()=>{});
  checkBaseline(root,state);
  ensure(stamp(tree)===stamp({revision:fingerprint(root),git:gitState(root)}),'Project changed during baseline checks. Inspect edits and preview again. Previous baseline retained.');
  const prior=state.baseline;
  const protectedPaths=[...new Set([...dirty(arrival.git),...dirty(tree.git),...setup.changed])];
  state.arrival=arrival;
  state.baseline={version:1,cycle:state.cycle,workflowRevision:state.history.length,
    capturedAt:new Date().toISOString(),protectedTests:state.testBaseline ?? 'absent',
    tree,setup,dirty:protectedPaths,impact:info.impact,manual,...outcome(commands,results,mode)};
  state.confirm=true;
  state.checks=commands;
  if(managed) {
    state.managed=true;
    delete state.hostApproved;
    delete state.assistantPlanning;
  }
  delete state.writeReview;
  delete state.writeGrants;
  record(state,prior?'baseline-replaced':'baseline-captured',mode,{revision,previous:prior && {
    revision:prior.tree.revision,environment:prior.environment,commands:prior.commands,manual:prior.manual}});
  store.save(state);
  const failed=results.some(r=>!r.passed);
  return {captured:true,failed,revision:state.history.length,baseline:planningFacts(state),results:state.baseline.commands,
    next:failed?'Inspect existing failures before approving the plan. Run loopsail next.':'loopsail next'};
}

function authorize(store,s,action,o) {
  ensure(s.baseline && !s.blocker,'Capture a baseline and resolve open questions first.');
  ensure(!o.check && !o.managed && o.manual===undefined,'Review does not configure checks.');
  const tree=snapshot(store.root);
  const paths=o.scope ?? [];
  const permission=action==='allow';
  const protectedFiles=s.writeReview?.dirty ?? s.baseline.dirty;
  ensure(permission ? paths.length && paths.every(p=>protectedFiles.includes(p)) : !paths.length,
    'Use baseline allow --scope FILE for exact paths listed as dirty on arrival.');
  const revision=digest(JSON.stringify([s.history.length,stamp(tree),action,paths]));
  if(!o.yes)return {revision,paths,git:tree.git,delta:delta(s.baseline.tree,tree,s.baseline.dirty),
    next:'Inspect changes and repeat the same arguments with --yes --revision '+revision};
  ensureWritable(tree.git);
  ensure(o.revision===revision,'Stale review. Preview these changes again.');
  if(permission) s.writeGrants={paths,stamp:stamp(tree)};
  else {
    s.writeReview={stamp:stamp(tree),branch:tree.git.branch,head:tree.git.head,
      dirty:[...new Set([...protectedFiles,...dirty(tree.git)])]};
    delete s.writeGrants;
  }
  record(s,'baseline-'+action,'Owner reviewed current worktree.',{revision,paths});
  store.save(s);
  return {next:'loopsail next'};
}

export function approvalGuard(root,s) {
  if(s.arrival && !s.baseline)throw new Stop('Preview loopsail baseline before approving this change.');
  if(!s.baseline)return;
  const tree=snapshot(root);
  if(tree.git.status!=='unknown' || s.managed)ensureWritable(tree.git);
  if(stamp(tree)!==(s.writeReview?.stamp ?? stamp(s.baseline.tree))) {
    const diff=delta(s.baseline.tree,tree,s.baseline.dirty);
    throw new Stop('Starting point changed. Review with loopsail baseline review. '+JSON.stringify({...diff,changed:diff.changed.slice(0,8),overlap:diff.overlap.slice(0,8)}));
  }
}
