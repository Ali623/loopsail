import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const cli = fileURLToPath(new URL('../bin/loopsail.mjs', import.meta.url));
function project(t) {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'loopsail-guide-'));
  t.after(() => fs.rmSync(cwd, {recursive:true, force:true}));
  return (...args) => execFileSync(process.execPath, [cli,...args], {cwd,encoding:'utf8'});
}

test('first install shows the repair loop and directs manual users to planning', t => {
  const run = project(t);
  const install = () => run('install','--agent','manual','--yes');
  assert.match(install(), /Build -> Check -> Review[\s\S]*Fix[\s\S]*Next: loopsail start/);
  assert.doesNotMatch(install(), /Your first project/);
  assert.match(run('start','Create a CLI','--type','cli'), /Next: loopsail approve/);
  assert.match(install(), /Next: loopsail next/);
});
