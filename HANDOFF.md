# LoopSail engineering handoff

Read this with [engineering status](IMPLEMENTATION_PLAN.md) before resuming. Keep the latest checkpoint, evidence, limitations and next action here. Revisit completed investigations only when inputs change.

## Current checkpoint

[Milestone 2](EXISTING_PROJECTS_PLAN.md) was approved and implemented on `feat/existing-projects` from `9a0167b`. The owner requested a merge into `main`. See the [feature pull request and checks](https://github.com/Ali623/loopsail/pulls?q=is%3Apr+head%3Afeat%2Fexisting-projects) for the outcome.

- The new wizard and read-only rescue overview inspect Git status, stack markers and test candidates. A selected scope adds imports, direct callers and related tests. Git results can be unknown. Submodules are excluded and renames appear as removal and addition.
- Baselines preserve the initial inventory and the test snapshot separately. The owner previews and confirms the current revision, environment and commands. Starting failures, skipped work and manual evidence remain distinct. The independent file baseline is unchanged.
- Plan approval checks for drift. Proposal writes over prior dirty files require explicit path approval. Direct editors and trusted commands can still affect the working tree.
- The CLI and dashboard report case changes, command results, coverage gaps and comparison limits. The local summary leaves out private goals unless the operator supplies a public description. See [the walkthrough](docs/WORKFLOW.md#existing-projects).

## Verified locally on 2026-12-28

Windows with Node 26.15.1 and npm 11.21.3. The final `npm test` run had 137 tests, 132 passed, zero failed and five skipped. Skips covered the large Bubblewrap workspace, symlink parent, confined provider, managed repairs and Linux two-cycle fixture.

The offline installer had 70 files matching the checkout. The local test archive SHA-256 was `f67c67a1c2644643717ce967b9307bcffd2f721d324ac9e1cd76db14f02c78cf`. Recompute for any distribution. The packed run of [existing project tests](tests/existing.test.mjs) and [reliability tests](tests/reliability.test.mjs) passed 16 tests with the Linux two-cycle fixture skipped. The new CLI journeys covered duplicate orders with and without Git, a new regression with an unchanged failure count, restart, repair, strict gate, preservation of staged and unstaged work, conflicts, failed capture, missing tools and manual-only evidence. The interactive Manual wizard was separately exercised through baseline capture and brief handoff.

Manual installation and Ledger verification passed. Ledger correctly failed its evidence gate. Ledger, Queue and Hours each reached ready with two repairs and five recorded checks. A synthetic eight-component, 160-file fixture measured approximately 392 ms for inspection, 243 ms for a comparison including the rescan and 15,011 bytes for the serialized snapshot during the full suite. These are local observations only. Both workflow YAML files parsed locally.

## Next action

Confirm the merged revision in Git history before release. The eight hosted jobs cover the Linux managed-baseline marker check, existing isolation fixtures, browser smoke and six Windows and Ubuntu jobs. Use their recorded results to avoid repeating completed checks.

Observe five first-time users fixing an existing-project defect. Record time to first useful action, where they pause and whether they can explain the result. Live assistant sessions require separate consent. Follow [release checks](.github/RELEASING.md) before distribution.

## Completed reliability milestone

[PR #12](https://github.com/Ali623/loopsail/pull/12) merged the [reliability plan](WORKFLOW_RELIABILITY_PLAN.md) into main as `9a0167b`. All eight jobs passed on the [pull request](https://github.com/Ali623/loopsail/actions/runs/52271872474) and [merged commit](https://github.com/Ali623/loopsail/actions/runs/52272187362). Targeted recovery, test manifests, managed continuity and strict case links are already implemented. Use the existing regression fixtures instead of repeating the original review.
