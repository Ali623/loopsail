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

test('manual project follows the displayed actions through repair and final review', t => {
  const run = project(t);
  assert.match(run('guide'), /Final checks/);
  run('start','Create a CLI','--type','cli');
  assert.match(run('approve'), /\[Build\][\s\S]*Current task/);
  assert.match(run('done','Implemented'), /\[Check\]/);
  assert.match(run('check','--manual','Tried both cases'), /\[Review\]/);
  assert.match(run('fix','Missing error message'), /\[Repair\][\s\S]*Missing error message/);
  run('done','Added error message');
  run('check','--manual','Read the message');
  const final = run('done','Accepted');
  assert.match(final, /Next: loopsail check --manual/);
  assert.doesNotMatch(final, /check --check/);
  assert.match(run('check','--manual','Retested both cases'), /\[Ready\][\s\S]*Next: loopsail report/);
  assert.equal(JSON.parse(run('next','--json')).stage,'ready');
});

test('managed handoffs prioritize stale data, questions and approval', async () => {
  const {packet} = await import('../src/context.mjs');
  const {dashboard} = await import('../src/visual.mjs');
  const s = {managed:true, tasks:[], checks:[], notes:[], history:[], stage:'build'};
  for (const stage of ['brief','plan','build','check','fix','review','final']) {
    assert.match(packet({...s,stage}).next,/loopsail run/);
  }
  assert.match(packet({...s,stage:'confirm'}).next,/loopsail approve/);
  assert.match(packet({...s,blocker:'Which?' }).next,/loopsail answer/);
  assert.match(dashboard({...s,stage:'review'},true),/loopsail reopen/);
});
