// Assistant verbs are intentions. They are never shell command names.
export const actions = {
  story:'Complete the current story through review',
  auto:'Continue approved stories through final checks',
  status:'Show the dashboard without changing anything',
  next:'Show the recommended action without running it',
  help:'Show available actions',
  start:'Discover requirements and save the brief',
  plan:'Design the solution and save ordered stories',
  approve:'Approve the displayed plan',
  revise:'Request changes to the plan',
  build:'Implement the current story and tests',
  check:'Run the current or final checks',
  review:'Review the implementation against the story',
  fix:'Repair the current failure and add regression coverage',
  verify:'Verify the finished project',
  report:'Inspect recorded evidence',
  answer:'Resolve the pending question',
  reopen:'Reopen changed work for checks and review'
};

const stages = {
  brief:['start'], plan:['plan'], confirm:['approve','revise'],
  build:['build'], check:['check'], review:['review'], fix:['fix'],
  final:['check'], ready:['verify','report','reopen']
};

export function available(s,stale=false) {
  const common=['status','next','help'];
  if (!s) return ['start',...common];
  const primary=s.blocker ? ['answer'] : stale ? ['reopen']
    : s.managed && !['confirm','ready'].includes(s.stage) ? []
    : s.stage==='ready' && s.checks?.length===0 ? ['report','reopen']
    : stages[s.stage];
  const modes=[];
  if(!s.managed && !s.blocker && !stale && s.checks?.length &&
      s.history?.some(e=>e.cycle===s.cycle && e.type==='approved')) {
    if(['build','check','review','fix'].includes(s.stage)) modes.push('story','auto');
    else if(s.stage==='final') modes.push('auto');
  }
  return [...new Set([...primary,...modes,...common,'report'])];
}

// A run is scoped to the history position at explicit invocation. Never persist
// a default mode that could authorize work in a later chat.
export function runWindow(s,mode,from) {
  const events=s.history.slice(from);
  const stopped=events.some(e=>e.cycle!==s.cycle || ![
    'built','checks-passed','check-failed','review-failed','fixed','accepted','ready'
  ].includes(e.type)) ? 'Workflow changed. Review before resuming.'
    : mode==='story' && events.some(e=>e.type==='accepted') ? 'Story reviewed.'
    : s.stage==='ready' ? 'Final checks complete.'
    : events.length>=40 ? 'Transition limit reached.'
    : s.stage==='fix' && events.filter(e=>e.task===s.index+1 && e.type==='fixed').length>=3
      ? 'Repair limit reached.' : null;
  return {mode,from,steps:events.length,stopped};
}
