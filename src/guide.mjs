export const welcome = [
  'LoopSail  /  Your first project',
  '',
  '  Choose an assistant or Manual',
  '              |',
  '              v',
  '  Describe your goal -> Review and approve the plan',
  '                               |',
  '                               v',
  '  Create a feature branch in the project folder',
  '  Repeat per task       Build -> Check -> Review',
  '                          ^        |        |',
  '                          +-- Fix <+--------+  if needed',
  '',
  '  All tasks accepted -> Final checks -> Ready for your review',
  '',
  '  Git: Push branch -> Pull request -> CI and owner merge',
  '',
  'Manual works without an AI account. Run loopsail next after planning.',
].join('\n');

const phases = [
  ['Plan', ['brief','plan']],
  ['Approve', ['confirm']],
  ['Build', ['build','fix']],
  ['Check', ['check']],
  ['Review', ['review']],
  ['Final checks', ['final']],
  ['Ready', ['ready']],
];

export function progress(stage) {
  return phases.filter(([,steps]) => !steps.includes('confirm') || stage === 'confirm')
    .map(([label,steps]) => steps.includes(stage) ? '['+(stage==='fix'?'Repair':label)+']' : label)
    .join(' > ');
}

export function nextAction(s, stale, fallback) {
  if (stale) return 'loopsail reopen';
  if (s.blocker) return 'loopsail answer "Your decision"';
  if (s.managed && !['confirm','ready'].includes(s.stage)) {
    return 'Repeat your loopsail run command with the same provider or worker and approved --scope.';
  }
  if (['check','final'].includes(s.stage)) {
    if (s.checks.length) return 'loopsail check';
    if (s.stage === 'final') return 'loopsail check --manual "Describe your final acceptance test"   or   loopsail reopen to add automated checks';
    return 'loopsail check --check "your test command"   or   loopsail check --manual "What you verified"';
  }
  return fallback;
}
