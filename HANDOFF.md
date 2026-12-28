# LoopSail engineering handoff

Read this checkpoint with [engineering status](IMPLEMENTATION_PLAN.md) before resuming. Update it after each verified milestone. Preserve unrelated work. If the branch or files changed, inspect the diff before relying on these results.

## Local validation on 2026-12-28

The owner approved [the reliability plan](WORKFLOW_RELIABILITY_PLAN.md). The reliability changes were developed on `feat/trustworthy-delivery` from `6abff76`. The owner requested a merge into `main`. Check Git history and the pull request for the merge result.

| Increment | Completed locally | Evidence |
|---|---|---|
| A | Managed checks stay isolated across cycles. Inherited commands in legacy state are recognized. An owner can preview a switch at brief and confirm the displayed revision to clear commands. | Inherited-command test covers maintenance, guided checks, automation and host confirmation. Linux two-cycle test is pending CI. |
| B | CLI, assistant and HTML report identify evidence gaps with task and criterion actions. Manual completion points to the report. | Read-only comparisons in tests/reliability.test.mjs |
| C | Targeted reopen previews the selected task and later tasks. Confirmation archives reviews, preserves repair counts and returns each affected task to checks. | Two-task manual recovery, stale revision, restart, failure, repair and passing gate |
| D1 | Reviewed test path and hash manifests detect replacements and renames. Shared manifests are deduplicated. Older reviews carry an advisory. | Replacement with identical command and count blocked. Restoring coverage and adding a file passed. |
| D2 | Optional strict gate validates version 2 case reports and matching final runs. Node reporter ships in examples. | Skips, duplicates, reassigned cases, ambiguous runs and changed runtime selection tested |
| E | Matrix and packaging workflows exercise the installed CLI. A Linux job requires four passing isolation tests. | YAML parsed locally. Hosted jobs have not run here. |

## Verified locally

Windows, Node 26.15.1, npm 11.21.3. The final `npm test` run had 125 tests, 120 passed, zero failures, five skips. Skips covered the large Bubblewrap workspace, symlink parent, confined provider, managed repairs and Linux two-cycle fixture.

The offline tarball contained 65 files matching the checkout byte for byte. No generated project state or local machine paths were found. SHA-256 for the local test archive was `8ad4b0fa13c51c0eb60642aa481bf9bf361c0f3965bd4c5cf70d31af0c2415b0`. Recompute for the actual release artifact.

A fresh offline installation passed Manual setup and four installed CLI scenarios. Ledger completed and verified. Its gate correctly rejected missing criterion links. Ledger, Queue and Hours each reached ready with two repairs and five recorded checks. A synthetic 50-task project used one manifest and 49,109 bytes of serialized state versus 44,729 without the manifest fields. This is a small fixture, not a large-repository benchmark.

## Next action

Before release, check the merged revision and its CI results, starting with the Linux isolation job. Require all four isolation fixtures to pass. Check the existing six OS and Node jobs and browser smoke test. Playwright was unavailable locally. No live assistant or remote GitHub settings were exercised. Follow [release checks](.github/RELEASING.md) before distributing anything.

## Avoid repeating work

The earlier manual recovery and disappearing regression scenarios are now automated in [reliability tests](tests/reliability.test.mjs). Run those tests for regressions instead of recreating the projects by hand. Do not retry failed CI with unchanged inputs. Capture the first failing assertion and environment, fix the cause, then rerun the affected job.

Whole-file tracking deliberately requests another review after edits to a shared test file. Measure unnecessary reviews in real projects before changing that policy. Strict case IDs depend on trusted runner reports. Keep independent checks in CI. Next product validation is five observed existing-project bug fixes and consented assistant smoke tests.
