# LoopSail engineering handoff

Read this with [engineering status](IMPLEMENTATION_PLAN.md) before resuming. Keep the latest checkpoint, evidence, limitations and next action here. Revisit completed investigations only when inputs change.

## Current checkpoint

The repository now targets package version `0.1.2`, matching the next release after the owner updated tags to `v0.1.0` and `v0.1.1`. The changelog contains the release summary. The README remains version-free.

[Milestone 3](ENGINEERING_WORKFLOWS_PLAN.md) merged into main through [PR #14](https://github.com/Ali623/loopsail/pull/14) as [c85b944](https://github.com/Ali623/loopsail/commit/c85b944ff844da3eddde1f998223e3ed8f0e2384). See [the user guide](docs/WORKFLOW.md#engineering-workflows) and [the new CLI fixtures](tests/engineering.test.mjs). All eight jobs passed on the [PR](https://github.com/Ali623/loopsail/actions/runs/52293809032) and [merged commit](https://github.com/Ali623/loopsail/actions/runs/52294256262), including Node 20, 22 and 24 on Windows and Ubuntu, browser smoke and Linux isolation with managed reproduction.

- Built the shared versioned policy and explicit plan approval first. Confirmed both duplicate-order paths and unknown-version handling against an offline installed archive before adding features and refactors.
- Bug reproduction records one owner-requested result, keeps repair counts intact and protects the reviewed test manifest. Feature plans validate task assignments and require observations at the last contributing task. Refactors preserve passing cases by command and execution mode. Manual completion remains separate from automated release evidence.
- Windows, Node 26.15.1 and npm 11.21.3 on 2026-12-29. The full suite passed 152 of 158 with zero failures. Six tests skipped for Linux isolation/managed execution, Bubblewrap and symlink coverage. Prior Chromium Ledger smoke and cross-platform CI results remain historical evidence, not a rerun in this QA cycle.
- Historical package QA from 2026-12-28: SHA-256 `ae788c7b097350aa6fc97df22d8f2dafb6c3d7c24af300917481a32ed83b0ac3`. All 72 archive entries matched the checkout. The packed reliability, existing-project and engineering tests passed 30 with two Linux skips. Manual install, JS demo, Ledger and both verify runs passed. Ledger correctly failed its checks-only release gate. Scripted benchmarks reached ready with two repairs and five checks each (Ledger 1900 ms, Queue 840 ms, Hours 851 ms). Recompute the digest before distribution.
- Test evidence uses eligible file hashes. An unrelated change to an existing test file can also trigger a pause. Environment identity distinguishes host and managed execution. It does not attest to installed dependency versions. The new interactive prompts and live coding assistants still need hands-on validation.

## Latest QA remediation checkpoint (2026-12-29)

The QA report and plan were supplied as summaries in chat; their downloadable consolidated files and original project fixtures are not in this checkout. Work is on branch `release/v0.1.2-metadata`, committed as [7477db1](https://github.com/Ali623/loopsail/commit/7477db11d67bae0196bddfd914561720cf0d9acf), and merged through [PR #17](https://github.com/Ali623/loopsail/pull/17) as [b5f23ae](https://github.com/Ali623/loopsail/commit/b5f23aec4f8fb57d42cde500147914aae1f62e9f). Post-merge CI run [#81](https://github.com/Ali623/loopsail/actions/runs/52592769031) passed all eight jobs.

- Cleanup now requires explicit `--scope` paths and limits writes to those paths, including Windows-style nested paths. Baseline, retest and rollback behavior remain in place.
- Ledger and Queue now buffer request bytes before UTF-8 decoding. Hours accepts only ASCII nonnegative whole-minute values and exact two-column rows.
- The three offline project recipes now emit case-level evidence and pass `gate --strict`. Verification output names readiness separately from passing commands.
- Missing check executables pause with a prerequisite message and do not consume a repair. Stack detection uses a bounded, symlink-free scan and recognizes common source extensions and nested manifests.
- The release packaging workflow compares packed and source CLI versions and complete help output.

Final local verification: `npm test` passed 152 of 158, zero failed, six skipped. An offline packed install on Windows matched source version/help, and its fresh JS demo and verification passed. The temporary QA archive was deleted and is not a release artifact.

Still unknown: the exact 61-command matrix and the three supplied independent project suites were not available to rerun. Linux-managed execution, full browser E2E and successful C compilation were not revalidated in this cycle. The generic scripted slug demo reports checks-only because its review has no linked criterion evidence; the three QA-target offline recipes pass strict gates.

## Platform confidence implementation checkpoint (2026-12-29)

Implementation is in progress on branch `feat/platform-confidence`, stacked on the documentation plan branch for PR #19. The package now requires Node 22. CI keeps the existing required check names temporarily and adds a Windows/macOS/Linux matrix on Node 22, 24 and 26. The new job packs and installs LoopSail offline, compares source and packed version/help, and runs an offline Manual demo. Managed execution remains Linux/Bubblewrap-only.

- Windows process handling now rejects `.cmd`/`.bat` launchers instead of invoking them through an implicit shell. Missing/unsupported check launchers pause with an actionable message without consuming a repair. Windows timeout cleanup attempts to terminate the full process tree.
- Proposal paths now accept Unicode letters and combining marks while retaining traversal, sensitive-file, link and Windows device-name protections.
- Added regression cases for Unicode/space paths, Windows device names and junction parents, unsupported batch launchers, and timeout child cleanup.
- Local Windows validation on Node 26.15.1: `npm test` passed 159, skipped 6, failed 0 (165 total). Skips are platform-specific Linux managed/isolation and direct symlink cases.
- A fresh packed archive (`loopsail-0.1.2.tgz`) installed offline in a disposable directory. Packed/source version and help matched; packed `guide`, offline demo and verification completed. The demo's expected result is checks-only, since its scripted review has no criterion-linked evidence.

Still pending: hosted Windows/macOS/Linux results for Node 22/24/26; review on actual macOS/Linux hosts; updating the live GitHub required checks after the additive matrix is stable; five consented first-use sessions; and the unavailable original QA report/fixtures. The current live ruleset must not be bypassed. Existing Node 20 required jobs are retained only for live check-name compatibility, not as a supported-runtime claim. Do not claim platform parity before hosted matrix success.

### Next action

Run the feature branch CI matrix. Fix any OS-specific failures, then review the concrete results and open/update the implementation PR against the platform-plan branch. After the matrix is stable, the repository owner must update the live required-check ruleset and its snapshot before retiring old check names. Recruit participants for the five-session study before making usability claims. The original independent QA acceptance criteria remain unverified until the report and fixtures are available.

## Completed existing-project milestone

[PR #13](https://github.com/Ali623/loopsail/pull/13) merged [Milestone 2](EXISTING_PROJECTS_PLAN.md) into main as `8c0f5cb`. All eight jobs passed on the [pull request](https://github.com/Ali623/loopsail/actions/runs/52284543909) and [merged commit](https://github.com/Ali623/loopsail/actions/runs/52285029841), including the Linux managed-baseline check.

- The new wizard and read-only rescue overview inspect Git status, stack markers and test candidates. A selected scope adds imports, direct callers and related tests. Git results can be unknown. Submodules are excluded and renames appear as removal and addition.
- Baselines preserve the initial inventory and the test snapshot separately. The owner previews and confirms the current revision, environment and commands. Starting failures, skipped work and manual evidence remain distinct. The independent file baseline is unchanged.
- Plan approval checks for drift. Proposal writes over prior dirty files require explicit path approval. Direct editors and trusted commands can still affect the working tree.
- The CLI and dashboard report case changes, command results, coverage gaps and comparison limits. The local summary leaves out private goals unless the operator supplies a public description. See [the walkthrough](docs/WORKFLOW.md#existing-projects).

## Milestone 2 verification on 2026-12-28

Windows with Node 26.15.1 and npm 11.21.3. The final `npm test` run had 137 tests, 132 passed, zero failed and five skipped. Skips covered the large Bubblewrap workspace, symlink parent, confined provider, managed repairs and Linux two-cycle fixture.

The offline installer had 70 files matching the checkout. The local test archive SHA-256 was `f67c67a1c2644643717ce967b9307bcffd2f721d324ac9e1cd76db14f02c78cf`. Recompute for any distribution. The packed run of [existing project tests](tests/existing.test.mjs) and [reliability tests](tests/reliability.test.mjs) passed 16 tests with the Linux two-cycle fixture skipped. The new CLI journeys covered duplicate orders with and without Git, a new regression with an unchanged failure count, restart, repair, strict gate, preservation of staged and unstaged work, conflicts, failed capture, missing tools and manual-only evidence. The interactive Manual wizard was separately exercised through baseline capture and brief handoff.

Manual installation and Ledger verification passed. Ledger correctly failed its evidence gate. Ledger, Queue and Hours each reached ready with two repairs and five recorded checks. A synthetic eight-component, 160-file fixture measured approximately 392 ms for inspection, 243 ms for a comparison including the rescan and 15,011 bytes for the serialized snapshot during the full suite. These are local observations only. Both workflow YAML files parsed locally.

## Later product validation

Observe five first-time users fixing an existing-project defect. Record time to first useful action, where they pause and whether they can explain the result. Live assistant sessions require separate consent. Follow [release checks](.github/RELEASING.md) before distribution.

## Completed reliability milestone

[PR #12](https://github.com/Ali623/loopsail/pull/12) merged the [reliability plan](WORKFLOW_RELIABILITY_PLAN.md) into main as `9a0167b`. All eight jobs passed on the [pull request](https://github.com/Ali623/loopsail/actions/runs/52271872474) and [merged commit](https://github.com/Ali623/loopsail/actions/runs/52272187362). Targeted recovery, test manifests, managed continuity and strict case links are already implemented. Use the existing regression fixtures instead of repeating the original review.
