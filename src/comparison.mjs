import {checkId} from './evidence.mjs';

export const environment = state => state.managed ? 'managed' : 'host';

// Retain results without logs. Commands that never started remain distinguishable.
export function outcome(commands, results, mode) {
  return {environment:mode,commands:commands.map((argv,index)=>{
    const run=results[index];
    const id=checkId(argv);
    if(!run || !run.argv || checkId(run.argv)!==id) return {id,status:'unrun'};
    return {id,...(run.invalid?{invalid:true}:{}),status:run.passed?'passed':'failed',reason:run.reason,durationMs:run.durationMs,tests:run.tests ?? []};
  })};
}

export function planningFacts(state) {
  const b=state.baseline;
  if(!b) return;
  return {environment:b.environment,checks:b.commands.map((r,i)=>({number:i+1,status:r.status})),
    changesOnArrival:b.dirty.length,affectedCandidates:b.impact?.files.length ?? 0,
    unresolved:b.impact?.unresolved ?? 0,omitted:b.impact?.omitted ?? 0,
    guidance:'Preserve existing work. Reproduce the defect, keep a regression test with the fix and rerun all checks.'};
}

function totals(row) {
  const tests=row?.tests ?? [];
  if(!tests.length)return null;
  return Object.fromEntries(['total','passed','failed','skipped'].map(key=>[key,tests.reduce((n,r)=>n+r[key],0)]));
}

function cases(row) {
  const entries=(row?.tests ?? []).flatMap(t=>t.cases ?? []);
  const map=new Map(entries.map(c=>[c.id,c.status]));
  return entries.length && map.size===entries.length ? map : null;
}

export function compare(before,after) {
  if(!before || !after) return {available:false,reason:before?'Awaiting a new check.':'No baseline for this cycle.'};
  if(before.environment==='manual'||after.environment==='manual')return {available:false,reason:'Manual evidence only.'};
  const rows=[];
  const ids=new Set([...before.commands,...after.commands].map(c=>c.id));
  for(const id of ids) {
    const left=before.commands.filter(r=>r.id===id), right=after.commands.filter(r=>r.id===id);
    const a=left.length===1 ? left[0] : null, b=right.length===1 ? right[0] : null;
    const row={id,before:a?.status ?? 'unknown',after:b?.status ?? 'unknown',
      baselineTotals:totals(a),currentTotals:totals(b),cases:[]};
    rows.push(row);
    if(before.environment!==after.environment || !a || !b) {
      row.limited='Changed environment or missing or ambiguous command.';
      continue;
    }
    const old=cases(a), current=cases(b);
    if(!old || !current) row.limited='Missing unique case reports. Compare command outcomes only.';
    if(!old) continue;
    for(const key of new Set([...old.keys(),...(current?.keys() ?? [])])) {
      const was=old.get(key), now=current?.get(key);
      const change=!now || now==='skipped' || was==='skipped' ? 'gap'
        : !was ? (now==='failed'?'newFailure':'newPass')
        : was==='failed' ? (now==='passed'?'fixed':'stillFailing')
        : now==='failed'?'regression':'unchanged';
      row.cases.push({id:key,change});
    }
  }
  return {available:true,rows};
}

export function comparisonText(result) {
  if(!result.available)return result.reason;
  return result.rows.map(row=>{
    const details=row.cases.filter(c=>c.change!=='unchanged').map(c=>c.id+' '+c.change);
    if(details.length>30)details.splice(30,details.length-30,'More results in loopsail report --compare --json');
    const totals=t=>t?t.passed+'/'+t.total+' passed':'no counts';
    return ['Check '+row.id.slice(0,10)+' | '+row.before+' ('+totals(row.baselineTotals)+') -> '+
      row.after+' ('+totals(row.currentTotals)+')',row.limited,...details].filter(Boolean).join('\n');
  }).join('\n');
}

// Free text and file names are local. Only counts and fixed labels leave this projection.
export function summary(state,result,delta,stale) {
  const counts={};
  for(const row of result.rows ?? []) for(const item of row.cases) counts[item.change]=(counts[item.change]??0)+1;
  return {cycle:state.cycle,stage:state.stage,stale,goal:'Supply --public-goal with a reviewed description.',reviewedTasks:state.tasks.filter(t=>t.done).length,
    changedEligibleFiles:delta ? delta.changed.length-delta.overlap.length : null,overlappingFiles:delta?.overlap.length ?? null,
    checks:state.latest?.commands.map(r=>r.status) ?? [],cases:counts,
    limited:stale || !result.available || result.rows.some(r=>r.limited),
    caution:'Changes may include independent edits. Review the diff and check the gate before sharing.'};
}
