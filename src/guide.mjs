import {accent, gold, interactive} from './terminal.mjs';

export function welcomeScreen(columns = 80, unicode = false) {
  const [tl,tr,bl,br,h,v] = unicode
    ? ['\u256d','\u256e','\u2570','\u256f','\u2500','\u2502']
    : ['+','+','+','+','-','|'];
  const steps = [
    'Choose an assistant or Manual',
    'Plan in your assistant or offline',
    'Approve -> Build -> Check -> Review',
    'Fix failures and repeat for each task',
    'Final checks -> Ready for your review',
  ];
  const boat = [
    '        |>',
    '       /|\\',
    '      / | \\',
    '     /  |  \\',
    '    /___|___\\',
    '  \\_____|_____/',
    '   ~~~     ~~~',
  ];
  const title = 'LoopSail';
  const subtitle = 'Your first project';
  const wide = columns >= 66;
  const width = wide ? 62 : Math.min(42, columns-4);
  if (width < 12) return [accent(title),subtitle,...steps].join('\n');

  const rows = [accent(tl+h.repeat(width)+tr)];
  function row(left, right='', style=gold) {
    const gap = wide ? 19 : Math.floor((width-left.length)/2);
    const start = wide ? left.padEnd(gap) : left.padStart(gap+left.length);
    const label = right.startsWith(title) ? accent(title)+right.slice(title.length) : right;
    rows.push(accent(v)+style(start)+label+' '.repeat(width-start.length-right.length)+accent(v));
  }
  if (wide) {
    row(boat[0],title+'   /   '+subtitle);
    row(boat[1]);
    steps.forEach((step,i)=>row(boat[i+2],'0'+(i+1)+'  '+step,i<3?gold:accent));
  } else {
    row('   |>  ');
    row('  /|\\  ');
    row(' /_|_\\ ');
    row('\\_____/','',accent);
    row(title,'',accent);
  }
  rows.push(accent(bl+h.repeat(width)+br));
  if (!wide) rows.push('',subtitle,...steps.map((s,i)=>'0'+(i+1)+'  '+s));
  rows.push('Git: Create branch -> Push -> Pull request -> CI and owner merge');
  return rows.join('\n');
}

export const welcome = welcomeScreen(process.stdout.columns, interactive);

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
  if (s.arrival && !s.baseline) return 'loopsail baseline';
  if (s.policy?.issue) return s.policy.issue.action;
  if (stale) return 'loopsail reopen';
  if (s.blocker) return 'loopsail answer "Your decision"';
  if (s.managed && !['confirm','ready'].includes(s.stage)) {
    return 'Repeat your loopsail run command with the same provider or worker and approved --scope.';
  }
  if (['check','final'].includes(s.stage)) {
    if (s.checks.length) return 'loopsail check';
    if(s.policy?.approved)return 'loopsail check --manual "Describe what you verified"';
    if (s.stage === 'final') return 'loopsail check --manual "Describe your final acceptance test"   or   loopsail reopen to add automated checks';
    return 'loopsail check --check "your test command"   or   loopsail check --manual "What you verified"';
  }
  return fallback;
}
