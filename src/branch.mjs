import {spawnSync} from 'node:child_process';

function git(root, ...args) {
  const result = spawnSync('git', ['-C',root,...args], {
    encoding:'utf8', timeout:3000, windowsHide:true
  });
  return result.status === 0 ? result.stdout.trim() : null;
}

// Keep local paths and branch names out of provider packets and saved state.
export function branchGuide(root, state = {}) {
  const lines = ['Project folder: '+root];
  const branch = git(root,'symbolic-ref','--short','-q','HEAD');
  const ready = state.stage === 'ready' && !state.stale && !state.blocker;
  if (!branch && git(root,'rev-parse','--is-inside-work-tree') !== 'true') {
    lines.push('No Git working tree detected or Git unavailable. Work here directly. For Git, initialize main and commit a baseline before creating a feature branch.');
    return lines.join('\n');
  }
  lines.push('Branch: '+(branch ? JSON.stringify(branch) : 'detached HEAD'));
  const base = git(root,'symbolic-ref','--short','-q','refs/remotes/origin/HEAD')?.replace(/^origin\//,'');
  if (!git(root,'rev-parse','--verify','HEAD')) {
    lines.push('Make an initial commit before branching. Keep local LoopSail records private.');
  } else if (!branch || ['main','master',base].includes(branch)) {
    lines.push('Create a feature branch in this folder before continuing. Choose an unused name, for example:',
      '  git switch -c feature/change-'+(state.cycle || 1));
  } else {
    lines.push('Keep this change and its repairs on this branch. Start each new feature on a fresh branch.');
    if (ready && state.verification?.results?.length && state.verification.results.every(r=>r.passed)) {
      lines.push('Review git status and git diff. Commit only intended files and push your branch.',
        'Open a pull request into '+JSON.stringify(base || 'main')+'. Ask the owner to merge only after review and required CI pass.');
    } else if (ready) {
      lines.push('Manual evidence only. Preview loopsail reopen --task T1 to add automated checks before merging.');
    }
  }
  return lines.join('\n');
}
