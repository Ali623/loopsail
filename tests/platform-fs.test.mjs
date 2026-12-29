import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {applyFiles} from '../src/guard.mjs';
import {fingerprint} from '../src/util.mjs';

function project(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'loopsail platform fs '));
  t.after(() => fs.rmSync(root, {recursive:true, force:true}));
  return root;
}

test('approved proposal paths preserve spaces and Unicode names', t => {
  const root = project(t);
  const hash = fingerprint(root);
  const files = [
    {path:'project notes/first draft.md', base:null, content:'# First draft\n'},
    {path:'project notes/na\u00efve r\u00e9sum\u00e9.md', base:null, content:'# R\u00e9sum\u00e9\n'}
  ];
  assert.deepEqual(applyFiles(root, {files}, ['project notes'], hash), files.map(row => row.path));
  assert.equal(fs.readFileSync(path.join(root, 'project notes', 'na\u00efve r\u00e9sum\u00e9.md'), 'utf8'), '# R\u00e9sum\u00e9\n');
});

test('Windows reserved device names are rejected on every host', t => {
  const root = project(t);
  const revision = fingerprint(root);
  for (const name of ['COM1.txt', 'COM\u00b9.txt', 'LPT\u00b3.log']) {
    assert.throws(() => applyFiles(root, {
      files:[{path:name, base:null, content:'must not be created'}]
    }, [name], revision), /Unsafe component/);
  }
});
test('Windows directory junctions are rejected as proposal parents', {skip:process.platform !== 'win32'}, t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'loopsail platform junction '));
  const target = path.join(root, 'target');
  const junction = path.join(root, 'junction');
  fs.mkdirSync(target);
  fs.symlinkSync(target, junction, 'junction');
  t.after(() => {
    fs.rmSync(junction, {recursive:true, force:true});
    fs.rmSync(root, {recursive:true, force:true});
  });

  const revision = fingerprint(root);
  assert.throws(() => applyFiles(root, {
    files:[{path:'junction/escape.txt', base:null, content:'must not be written'}]
  }, ['junction'], revision), /link|special/i);
  assert.equal(fs.existsSync(path.join(target, 'escape.txt')), false);
});
