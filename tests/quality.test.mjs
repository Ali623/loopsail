import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {scan} from '../src/quality.mjs';

test('rescue distinguishes conflict markers from inline string literals', t => {
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'loopsail-scan-'));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  fs.writeFileSync(path.join(root,'parser.js'),"const marker = '<<<<<<< HEAD';");
  fs.writeFileSync(path.join(root,'notes.md'),'Title\r\n<<<<<<< HEAD\r\nleft\r\n=======\r\nright\r\n>>>>>>> topic\r\n');
  const conflicts=scan(root).issues.filter(issue=>issue.rule==='merge marker');
  assert.deepEqual(conflicts.map(({path,line,severity})=>[path,line,severity]),[['notes.md',2,'block']]);
});
