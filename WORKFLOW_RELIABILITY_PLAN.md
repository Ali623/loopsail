# LoopSail workflow reliability plan

Approved for implementation against commit `6abff76`. See [the handoff](HANDOFF.md) for actual progress. [Engineering status](IMPLEMENTATION_PLAN.md) remains the record of shipped behavior.

## Approved scope

Users should be able to trust what passed, fix missing evidence and safely resume work on the next feature. A developer without an assistant must be able to complete the same workflow offline.

| Order | Work | Why now | Depends on |
|---|---|---|---|
| A | Keep managed checks isolated across features | A change of goal should never silently change where inherited commands execute | Independent |
| B | Explain each evidence gap and give a recovery action | Users need to understand which task or requirement prevents approval | Independent |
| C | Recheck earlier tasks without rewriting history | A stricter gate needs a usable recovery path | B |
| D | Detect changes to previously reviewed tests | The same passing command can run a different suite | B, C |
| E | Prove the workflow from a packaged install and enforce Linux isolation tests | Make the release decision reproducible | A through D |

A and B can proceed independently. Add tests and documentation in each pull request. Start the Linux job with A. E is the release decision. Keep each change independently reviewable and avoid a repository-wide refactor.

## What prompted this plan

- In a disposable two-task project, replacing the addition test with a subtraction test kept the command and pass count unchanged. The gate passed both criteria. [Evidence matching](src/evidence.mjs#L29) checks command identity and summary support.
- In another two-task project, following the manual-to-automated recovery advice produced passing verification and a blocked gate. [Reopen](src/workflow.mjs#L234) only revisits the last task. The first task still lacked automated review checks.
- Source inspection found that [newCycle](src/workflow.mjs#L96) carries commands forward while the [CLI](bin/loopsail.mjs#L337) removes managed mode. This is a risk to verify with a Linux fixture. It was not reproduced in the Windows review.

## A. Preserve the execution boundary

**Owner outcome** — Starting a new feature never authorizes inherited managed checks to run on the host.

- Keep execution environment separate from per-cycle plan, reviewer and write permissions. Carry forward the managed restriction. Require fresh write scopes and explicit provider selection or the installed provider. Assign roles automatically.
- Use one shared policy check before launching commands in guided checks, verification, automation, managed runs and maintenance commands. Cover rescue and cleanup explicitly. Keep ordinary trusted local projects working.
- If isolation is unavailable, stop before spawning checks and explain recovery. Allow a deliberate switch through a dedicated owner action showing the commands and execution environment, bound to the displayed revision. Clear inherited commands on switching to host execution and require fresh authorization. No assistant reply can authorize this transition.
- For existing state, honor the managed flag. If archived managed checks appear to have been inherited into an unmarked cycle, pause for confirmation before host execution. Document the limits of mutable local state.

**Acceptance** — A managed fixture completes a cycle and starts a second. A harmless marker written by the check stays inside the disposable workspace. Host paths refuse inherited commands, including after restart. Missing isolation, changed revisions and unapproved switches start no check process. A manual project still completes offline.

**Primary files** — [workflow](src/workflow.mjs), [CLI](bin/loopsail.mjs), [commands](src/commands.mjs), [managed runner](src/managed.mjs), [verification](src/verification.mjs).

## B. Give every blocker a useful next step

**Owner outcome** — A user can tell whether commands passed, what was reviewed and why the gate is blocked.

- Add one read-only assessment function shared by CLI, assistant suggestions and dashboard. Preserve existing JSON fields and exit codes. Add structured issues with stable code, task ID, criterion key when applicable, reason and suggested action.
- Reuse cycle-qualified criterion keys and existing task IDs. Keep command success, review evidence and the full gate decision separate. Show full gate status only after its scan. Identify external findings as applying to that invocation.
- A manual-only project should recommend report or automated rechecking. Never recommend verify as the immediate action when no checks exist. When recovery is unavailable, state the limitation until C ships.
- Show a concrete task in every task-level error. For example, “T1 was accepted manually. Recheck T1 with an approved test command.”

**Acceptance** — Test manual-only, mixed, stale, checks-only, complete and externally blocked projects. CLI text, JSON, assistant and dashboard agree on the same underlying evidence. Read-only inspection leaves workflow history unchanged.

**Primary files** — [evidence](src/evidence.mjs), [actions](src/actions.mjs), [guide](src/guide.mjs), [context](src/context.mjs), [dashboard](src/visual.mjs).

## C. Recover earlier tasks safely

**Owner outcome** — A manual project can earn automated evidence without starting over.

- Add `loopsail reopen --task T1` for completed cycles currently at ready. Keep bare `reopen` compatible. Show which tasks will need review before changing state. Support revision-checked confirmation for assistants.
- For this release, invalidate the selected task and every later task in order. This conservative rule fits the current sequential engine and handles undeclared dependencies. Keep earlier unaffected approvals unless their evidence is independently stale.
- Save superseded observations and reasons in history. Reset current acceptance, evidence and final verification for affected tasks. Preserve approved checks, protected baselines, plan approval, prior failure history and repair counts. Resume at check. Reuse normal check, review and repair transitions without forcing new implementation work for an unchanged task.
- Ensure automatically advanced tasks in the recheck sequence return to check. Bound retries and persist progress under the existing writer lock. Manual observations remain manual forever.

**Acceptance** — Complete two tasks manually, reopen T1, authorize automated checks, review both tasks, run final checks and pass verify and gate. Repeat with a failing T2, restart mid-recovery, an invalid task ID, a stale confirmation and an exhausted repair budget. Failed requests leave state unchanged.

**Primary files** — [workflow](src/workflow.mjs), [store](src/store.mjs), [CLI](bin/loopsail.mjs), [planning instructions](src/planning.mjs).

## D. Protect regression evidence in two increments

**Owner outcome** — A passing replacement test cannot silently stand in for an earlier reviewed test in the reproduced scenario.

### D1. Ship a conservative safeguard in the first release

- At successful check time capture a deterministic manifest of eligible test paths and content hashes using existing file classification. Include the independent-test baseline. Bind accepted observations to that manifest and the runner-supplied command identity. Store hashes and relative paths only, deduplicated by manifest ID.
- Compare accepted manifests with the final and verified test inventory. A removed, renamed or edited previously reviewed test file requires fresh review of its affected tasks. Additions alone do not invalidate existing files. Report the earliest affected task and changed paths.
- Make the default gate block known stale test evidence. Keep command verification available. Explain when only command-level evidence exists, including unrecognized runners, excluded files and older workflows. Never infer historical hashes from current files.
- Keep this limitation visible. Test-file changes can trigger extra reviews, including when a new case is appended to a shared file. Unchanged files do not establish which individual cases ran.

**Acceptance** — Repeat the addition/subtraction scenario with unchanged test count and command. Gate must block and name T1. Restore and rerun the original test or explicitly re-review replacement coverage through C. Also test a renamed file, an unrelated source edit followed by checks, a new test file, legacy evidence, and a suite that stops reporting tests.

### D2. Follow up with test identities after D1 is validated

Define a bounded versioned test-results format with stable case IDs and outcomes. Add one Node adapter and a portable fixture before supporting more runners. Allow an opt-in strict gate to require the linked cases to execute and pass. Reject missing, skipped, ambiguous or duplicate IDs. Aggregate summaries remain usable for command checks. Runner claims still require trusted tests and independent CI.

Measure unnecessary re-reviews on a shared test suite before making case-level enforcement the default. Do not promise semantic proof of requirement coverage.

**Primary files** — [test results](src/test-results.mjs), [process](src/process.mjs), [stack conventions](src/stack.mjs), [evidence](src/evidence.mjs), [verification](src/verification.mjs).

## E. Release checks and Git workflow

1. Use a feature branch and one focused pull request per increment. Include a regression test that fails on the previous behavior, the implementation, compatibility fixtures and user-facing instructions.
2. Run `npm test` and the existing OS and Node matrix. Keep the browser job. Add a dedicated Linux isolation job that provisions Bubblewrap and fails if required fixtures cannot execute. Keep existing required check names. Verify the new job on a pull request before updating live branch rules and their snapshots.
3. Pack once from the reviewed commit. Inspect the archive for private state and machine-specific files. Install that archive offline in a fresh directory. Run Manual setup, a fresh Ledger demo, verify, the expected checks-only gate rejection, and all three benchmarks.
4. Run both reproduced scenarios through the installed CLI. Add a positive example that reaches a passing gate. Exercise a fresh session halfway through recovery. Run the managed two-cycle fixture from the installed package on Linux.
5. Record the commit, archive checksum, environments, pass counts, skips and unresolved limitations. Keep publishing and remote policy changes under separate owner authorization.

## Scale and compatibility constraints

- Keep policy and evidence decisions in pure functions where possible. CLI and assistant adapters render those decisions. Derive test inventory during existing scans where practical. Avoid rescanning the repository per task.
- Keep state additions optional and backward readable. Test old workflow files, legacy state directories and interrupted saves. If a format change becomes necessary, require an explicit migration design and rollback fixture before writing it.
- Track check duration, gate duration and state size for a 50-task project with shared tests. Compare before and after against the same fixture. Store one manifest per distinct test inventory. Never persist raw test source in evidence.
- Preserve explicit provider choice, automatic roles, instruction-file protections, bounded repairs, separate manual evidence and offline operation.

## After the first release

Run five observed sessions with new users using an existing-repository bug fix. Measure time to first useful action, successful recovery and whether users can explain the gate result. Use those results to prioritize case-level evidence, baseline comparison and sanitized CI exports. Keep live provider claims limited to consented, recorded compatibility tests.

Defer hosted coordination, deployment automation, additional providers and large architectural changes. Revisit them after the local workflow passes the release checks.

## Implementation decisions

1. Validate D1 against a packed install before adding the optional D2 gate.
2. Recheck from the selected task onward until dependency metadata is reliable.
3. Require renewed review of changed test files for the default gate while keeping ordinary command verification available.
