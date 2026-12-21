import { createInterface } from 'node:readline/promises';

import { detect } from './stack.mjs';
import { argv, display, ensure, string } from './util.mjs';

export async function setup(root, goal, options) {
  const detected = detect(root);
  const defaultStack = detected.stack.join(', ') || 'Choose a suitable stack';
  if (goal) {
    return { goal: string(goal, 'Goal'), stack: options.stack || defaultStack,
      checks: (options.check || []).map(argv) };
  }
  ensure(process.stdin.isTTY && process.stdout.isTTY,
    'Give a goal, for example: loopsail init "Build a personal website" --check "npm test"');
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  try {
    console.log('\nLoopSail | Start a software project\n');
    const task = string(await rl.question('What would you like to build or change? '), 'Goal');
    const stack = options.stack ||
      (await rl.question('Language or framework [' + defaultStack + ']: ')).trim() || defaultStack;
    const checks = (options.check || []).map(argv);
    if (!checks.length) {
      const proposed = detected.suggestions[0];
      const hint = proposed ? display(proposed) : 'leave blank to choose later';
      const text = (await rl.question('How should I check it? [' + hint + ']: ')).trim();
      if (text) checks.push(argv(text));
      else if (proposed) checks.push(proposed);
    }
    return { goal: task, stack, checks };
  } finally { rl.close(); }
}
