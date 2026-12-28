import {requireKnown} from './policy.mjs';
import {requiresIsolation} from './execution.mjs';
import {testBaseline} from './protection.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { atomic, ensure, exists, Stop } from './util.mjs';
import { validate } from './workflow.mjs';

// Resume an existing project in place. Never copy or replace a user's previous state.
export function workflowDir(root) {
  for (const name of ['.loopsail', '.edai']) {
    const dir = path.join(root, name);
    if (exists(dir)) return dir;
  }
  return null;
}

export class Store {
  constructor(root) {
    this.root = fs.realpathSync(root);
    this.dir = workflowDir(this.root) ?? path.join(this.root, '.loopsail');
    this.state = path.join(this.dir, 'workflow.json');
    this.lock = path.join(this.dir, 'writer.lock');
  }
  present() { return exists(this.dir); }
  init(state) {
    ensure(!this.present(), 'Project data already exists. Use loopsail next to inspect it or choose another folder.');
    state.testBaseline = testBaseline(this.root);
    const temp = fs.mkdtempSync(path.join(this.root, '.loopsail-init-'));
    try {
      fs.writeFileSync(path.join(temp, '.gitignore'), '*\n', { flag: 'wx' });
      atomic(path.join(temp, 'workflow.json'), JSON.stringify(validate(state), null, 2) + '\n');
      fs.renameSync(temp, this.dir);
    } finally { fs.rmSync(temp, { recursive: true, force: true }); }
  }
  inspect() {
    ensure(this.present(), 'Run loopsail init in your project first.');
    ensure(fs.lstatSync(this.dir).isDirectory(), 'Expected a real project state directory.');
    ensure(fs.lstatSync(this.state, { throwIfNoEntry: false })?.isFile(),
      'No compatible workflow.json found. Existing files were left untouched.');
  }
  load() {
    this.inspect();
    const state = validate(JSON.parse(fs.readFileSync(this.state, 'utf8')));
    if (requiresIsolation(state)) {
      state.managed = true;
      delete state.assistantPlanning;
    }
    return state;
  }
  save(s) {
    requireKnown(s);
    this.inspect();
    atomic(this.state, JSON.stringify(validate(s), null, 2) + '\n');
  }
  async write(fn,inspectOnly=false) {
    this.inspect();
    try { fs.writeFileSync(this.lock, String(process.pid), { flag: 'wx' }); }
    catch (e) {
      if (e.code === 'EEXIST') throw new Stop('Another writer is active. Check ' + this.lock + '.');
      throw e;
    }
    try { const state=this.load(); if(!inspectOnly)requireKnown(state); return await fn(state); }
    finally { fs.rmSync(this.lock, { force: true }); }
  }
}
