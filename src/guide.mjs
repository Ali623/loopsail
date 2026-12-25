import {heading,accent} from './terminal.mjs';

export const welcome = [
  heading('Your first project'),
  '',
  '  '+accent('01')+'  Choose an assistant or Manual',
  '  '+accent('02')+'  Describe your goal and approve the plan',
  '  '+accent('03')+'  Create a feature branch if using Git',
  '  '+accent('04')+'  Build -> Check -> Review',
  '       ^        |        |',
  '       +-- Fix <+--------+  if needed',
  '  '+accent('05')+'  Final checks -> Ready for your review',
  '',
  '  Git: Push branch -> Pull request -> CI and owner merge',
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
