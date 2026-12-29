# Merging into main

Open a pull request from a feature branch. Update it with the latest main,
resolve review conversations and wait for the browser job, all six current
Windows and Linux required checks, and all nine platform matrix jobs for
Windows, macOS and Linux on Node 22, 24 and 26. The owner performs the merge
on GitHub.

Two active rulesets apply together. The files here are snapshots for review.
Editing them does not update GitHub settings.

- [Main - owner merges only](https://github.com/Ali623/loopsail/settings/rules/30500924)
  restricts updates to the repository admin role through pull requests.
  Ali623 is the sole admin. Recheck that assumption after any ownership
  transfer or permission change. See [rulesets/owner.json](rulesets/owner.json).
- [Main - pull request and CI](https://github.com/Ali623/loopsail/settings/rules/30500922)
  requires the seven GitHub Actions checks with an up-to-date branch,
  blocks deletion and force pushes and has no bypass actors. See [rulesets/gate.json](rulesets/gate.json).
  No second reviewer is required for the owner's own work.

The old Node 20 matrix jobs remain temporarily because their check names are required by the live ruleset. They are compatibility jobs and do not claim Node 20 support.

The current test check names remain in the live ruleset while the new platform
matrix is additive. After the new matrix is stable, update the live
ruleset and [rulesets/gate.json](rulesets/gate.json) to require its checks before
retiring old check names.

Before renaming a job or changing the Node matrix, run the replacement
checks alongside the current checks. Update the live required checks
and [rulesets/gate.json](rulesets/gate.json) before retiring old names. Otherwise merges can stall.
