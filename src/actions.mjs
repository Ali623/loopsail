// Assistant verbs are intentions. They are never shell command names.
export const actions = {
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
  final:['check'], ready:['verify','report']
};

export function available(s,stale=false) {
  const common=['status','next','help'];
  if (!s) return ['start',...common];
  const primary=s.blocker ? ['answer'] : stale ? ['reopen']
    : s.managed && !['confirm','ready'].includes(s.stage) ? []
    : stages[s.stage];
  return [...new Set([...primary,...common,'report'])];
}
