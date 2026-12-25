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

test('keyboard choices wrap and reject unavailable shortcuts', async () => {
  const {selection} = await import('../src/terminal.mjs');
  assert.equal(selection(0,'up',8),7);
  assert.equal(selection(7,'down',8),0);
  assert.equal(selection(1,'8',8),7);
  assert.equal(selection(1,'9',8),null);
  assert.equal(selection(1,'0',8),null);
});

test('redirected output stays plain and explicit install stops before planning', t => {
  const run = project(t);
  const output = run('install','--agent','manual','--yes');
  assert.doesNotMatch(output,/\x1b|What would you like to build/);
  assert.match(output,/Next: loopsail start/);
  assert.doesNotMatch(run('guide'),/\x1b/);
  run('start','Example CLI','--type','cli');
  const packet = JSON.parse(run('next','--json'));
  assert.equal(packet.stage,'confirm');
  assert.match(packet.next,/loopsail approve/);
});

test('sailboat stays inside a rectangular frame at common terminal widths', async () => {
  const {welcomeScreen} = await import('../src/guide.mjs');
  for(const columns of [16,32,48,65,66,80,120]) {
    for(const unicode of [true,false]) {
      const lines = welcomeScreen(columns,unicode).replace(/\x1b\[[\d;]*m/g,'').split('\n');
      const end = lines.findIndex((line,i)=>i>0 && line.startsWith(unicode?'\u2570':'+'));
      assert.ok(end>4);
      const frame = lines.slice(0,end+1);
      assert.ok(frame.every(line=>line.length===frame[0].length && line.length<columns));
      assert.match(frame.join('\n'),/\|>[\s\S]*\\_____.*\//);
      assert.match(frame.join('\n'),/LoopSail/);
      assert.match(lines.join('\n'),/Build -> Check -> Review/);
    }
  }
  assert.match(welcomeScreen(10),/LoopSail/);
});
