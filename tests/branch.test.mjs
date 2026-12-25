import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {branchGuide} from '../src/branch.mjs';

test('branch advice follows -C and proposals persist in that checkout', t => {
  const parent = fs.mkdtempSync(path.join(os.tmpdir(),'loopsail-branch-'));
  t.after(()=>fs.rmSync(parent,{recursive:true,force:true}));
  const root = fs.realpathSync(fs.mkdirSync(path.join(parent,'real project'),{recursive:true}));
  const run = (exe,...args)=>execFileSync(exe,args,{cwd:parent,encoding:'utf8',stdio:'pipe'});
  const git = (...args)=>run('git','-C',root,...args);
  const cli = (...args)=>run(process.execPath,fileURLToPath(new URL('../bin/loopsail.mjs',import.meta.url)),'-C',root,...args);
  assert.match(branchGuide(root),/No Git/);
  git('init','-b','main');
  assert.match(branchGuide(root),/initial commit/);
  git('-c','user.name=Tester','-c','user.email=test@example.com','commit','--allow-empty','-m','Baseline');
  cli('start','Example CLI','--type','cli','--check','node checks.mjs');
  assert.match(cli('approve'),/git switch -c feature/);
  assert.equal(git('branch','--show-current').trim(),'main');
  git('switch','-c','feature/example');
  assert.match(cli('next'),/feature\/example/);
  const {revision} = JSON.parse(cli('context','--json'));
  const content = 'console.log("checked")';
  fs.writeFileSync(path.join(parent,'proposal.json'),JSON.stringify({
    revision,summary:'Added check',files:[{path:'checks.mjs',base:null,content}]
  }));
  assert.throws(()=>cli('submit','../proposal.json'),/No files written/);
  assert.equal(JSON.parse(cli('next','--json')).stage,'build');
  const apply = (...args)=>JSON.parse(cli('apply','../proposal.json','--scope','checks.mjs',...args));
  assert.equal(apply().preview,true);
  assert.equal(fs.existsSync(path.join(root,'checks.mjs')),false);
  assert.equal(apply('--yes').project,root);
  assert.equal(fs.readFileSync(path.join(root,'checks.mjs'),'utf8'),content);
  cli('done','Added check');
  cli('check');
  cli('done','Reviewed');
  assert.match(cli('check'),/pull request into "main"/);
  assert.match(cli('verify'),/owner to merge/);
  fs.appendFileSync(path.join(root,'checks.mjs'),'\n');
  assert.doesNotMatch(cli('next'),/owner to merge/);
  assert.equal(git('rev-parse','main'),git('rev-parse','HEAD'));
  assert.doesNotMatch(branchGuide(root,{stage:'ready',verification:{manual:'ok'}}),/owner to merge/);
});
