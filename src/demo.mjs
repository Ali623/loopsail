import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ensure, exists } from './util.mjs';
import { Store } from './store.mjs';
import { create } from './workflow.mjs';
import { driver } from './process.mjs';
import { auto } from './runner.mjs';

export const examples = {
  js: { stack: 'JavaScript', checks: [['node', 'test.mjs']] },
  python: { stack: 'Python', checks: [[process.platform === 'win32' ? 'python' : 'python3', '-B', 'test_slug.py']] },
  c: { stack: 'C', checks: [['cc','-std=c11','-Wall','-Werror','test.c','-o','build/slug-test'], ['./build/slug-test']] },
};

export async function demo(target, language, log) {
  ensure(Object.hasOwn(examples, language), 'Use --lang js, python or c.');
  ensure(!exists(target) || (fs.lstatSync(target).isDirectory() && !fs.readdirSync(target).length),
    'Choose a new or empty demo folder.');
  fs.mkdirSync(target, { recursive: true });
  // Keep the compiled test outside the source fingerprint across repairs.
  if (language === 'c') fs.mkdirSync(path.join(target, 'build'));
  const spec = examples[language];
  const store = new Store(target);
  const state = create('Create a URL slug helper and document it.', spec.stack, spec.checks);
  store.init(state);
  const script = fileURLToPath(new URL('../examples/offline-driver.mjs', import.meta.url));
  const agent = driver([process.execPath, script, language]);
  const progress = message => {
    if (message.startsWith('Check failed.') && store.load().tasks[0].fixes === 0 && !message.includes('ENOENT')) log('Expected failure: the first version used an underscore. Retrying with a fix.');
    else if (message.includes(' | fix | ') && store.load().feedback?.kind === 'review') {
      log('The reviewer requested an empty-input test. Returning to the developer.');
      log(message);
    } else log(message);
  };
  await store.write(s => auto(store, s, { agent, maxSteps: 25, maxFixes: 3, timeout: 25, log: progress }));
  const outcome = store.load();
  ensure(outcome.stage === 'ready' && outcome.history.some(e => e.type === 'check-failed') &&
    outcome.history.some(e => e.type === 'review-failed'), 'Unexpected demo outcome.');
  log('Demo passed using a scripted driver and real local checks. See loopsail -C ' + JSON.stringify(path.relative(process.cwd(), target) || '.') + ' report');
}
