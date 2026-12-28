# Milestone 2 | Working in an existing project

**Status** Approved against `9a0167b`. See [the handoff](HANDOFF.md) for implementation and verification progress.

## Outcome

A developer opens an existing project to fix a defect. Before changing code, they can see what was already modified, which tests ran and what failed. After the fix, they can distinguish improvements, regressions and gaps in coverage. They can resume in a new terminal without an assistant or the original chat.

Start with one offline bug fix from inspection through review. Keep normal setup for empty folders and the existing commands for projects already in progress.

## What to reuse

| Available in main | Missing piece |
|---|---|
| [Stack detection](src/stack.mjs) and [repository inspection](src/quality.mjs) | One concise view of detected tools, likely components, exclusions and suggested checks |
| [Branch guidance](src/branch.mjs) and [saved file comparisons](src/changes.mjs) | Distinguish work present on arrival from later changes. Keep the existing user-controlled file baseline intact. |
| [Rescue checks](src/commands.mjs), [managed execution](src/managed.mjs) and [test reports](src/test-results.mjs) | A durable record of starting test results with known limits and execution environment |
| [Focused context](src/focus.mjs) and [local import hints](src/dependencies.mjs) | Explain why a file or test may be affected, including direct callers and unresolved references |
| [Questionnaire](src/onboard.mjs), [assistant planning](src/planning.mjs) and [evidence](src/evidence.mjs) | Carry the starting facts into the approved plan, final comparison and a shareable summary |

## User experience

1. Run `loopsail` in a populated folder. An active workflow resumes normally. For new work, offer **Change this project** alongside normal setup. Show a short read-only overview before any installation writes. Explain what LoopSail would add.
2. Describe the goal and select a starting file or component if known. Show suggested checks without running project code. Allow an explicit manual path.
3. Review the exact commands and execution environment. Record a baseline at the current revision before implementation. Show failures and gaps immediately.
4. Review the proposed work, affected files, tests and risks. Approve the displayed plan. Confirm the working branch if using Git. Preserve existing edits.
5. Follow the established build, check, fix and review stages. Reproduce the reported defect and keep a regression test with the fix. Final verification compares the results with the stored baseline.
6. Read the local report. Preview a sanitized pull request summary. The workflow never pushes or opens a pull request automatically.

For scripts, extend existing commands with `loopsail rescue --json` for inspection, a `loopsail baseline` preview and revision-bound confirmation for capture, and `loopsail report --compare` for results. The wizard should present the next action without requiring users to memorize these commands.

## Delivery sequence

### 1. Read-only inspection and preservation of existing work

Build one inspection result shared by the wizard and rescue. Include stack markers, component roots, likely test locations, Git availability, branch, HEAD, staged changes, unstaged changes, untracked files and conflict state. Use relative paths, bounded output and explicit unknowns. Keep conventions in stack adapters. Treat architecture inferred from filenames as a hint.

Collect Git information locally with bounded, machine-readable output. Avoid network calls, index writes and repository-defined external helpers. If Git inspection fails, distinguish unknown status from a clean tree. Never stash, switch, reset, stage or discard work automatically.

**Acceptance**  A disposable dirty repository retains byte-identical tracked and untracked files and unchanged staged content after inspection. Test spaces, renames, nested folders, detached HEAD, conflicts, no Git, inaccessible Git, ignored secrets and an empty directory. Inspection creates no workflow state or assistant instructions and launches no project commands.

### 2. Capture a trustworthy starting point

Create an optional, versioned baseline per workflow cycle. Keep the arrival snapshot from step 1 distinct from the test snapshot after approved setup. Identify setup changes separately. Store relative file hashes, source fingerprint, protected-test baseline, workflow revision, execution environment, command identities, durations, outcomes and available case IDs. Reuse existing private state, locking and atomic saves. Preserve the independent `changes --yes` baseline.

Use the same execution policy, isolation and timeout controls as normal verification. Select managed execution before the first baseline command when needed. A suggested command or assistant response cannot grant permission. Manual observations stay separate. If the tree changes during capture, discard the comparison result and explain how to retry. Preserve a previous valid snapshot on interruption. Replacing a recorded baseline requires a fresh owner decision and history entry.

**Acceptance**  Restart after capture, recover the same record, and show one next action. Test stale approval, command timeouts, an unavailable executable, source mutation, managed isolation failure and a failed first command followed by unexecuted commands. Mark the latter as unrun. Never silently rerun on resume.

### 3. Connect the starting point to planning

From a user-selected file, reuse the bounded import graph and add direct reverse references and related test candidates. Explain each match and show omissions. A suggested file grants no read-sharing or write permission. Keep paths, local changes and source private unless explicitly selected for sharing.

Use the same structured summary in manual and assistant planning. Include the defect, expected result, existing failures, relevant checks and files at risk. Require explicit plan approval. If the source, branch or overlap with existing edits changes before implementation, show the delta and pause for review. Require deliberate owner confirmation before LoopSail writes a path already dirty on arrival. Unresolved merge conflicts block automated writes. Direct editor changes remain outside LoopSail's control.

**Acceptance**  Test a direct caller, an import cycle, an unresolved import, an excluded file, a changed branch and an overlapping user edit. A rejected proposal leaves the worktree and index unchanged. Manual planning still works with no provider installed.

### 4. Compare results and prepare a review summary

Implement comparison as a pure function. Render its output in text, JSON and the dashboard. Use the same command identity and execution environment. Match individual cases only when unique stable IDs exist in both runs. Display aggregate totals separately.

| Before and after | Report |
|---|---|
| Same identified case failed, then passed | Fixed |
| Same identified case passed, then failed | Regression |
| Same identified case failed twice | Still failing |
| Newly observed case fails | New failing case, origin unknown |
| Previously observed case missing, skipped or unrun | Coverage gap |
| Changed command or environment, missing case IDs or incompatible results | Comparison limited. Show available facts only. |

A pre-existing failure may be investigated after owner acknowledgment. It still blocks successful verification and release. A lower failure count alone cannot establish that the same defect was fixed. A failed check must still display the comparison while the workflow enters repair. Keep existing repair budgets and gate rules.

Generate a local summary with the goal, reviewed changes, checks, coverage gaps and remaining risks. Exclude raw logs, source, credentials, absolute paths and unrelated work. If attribution is uncertain, say so. Allow preview before copying.

**Acceptance**  Two runs with equal failure counts but different failing case IDs show one fix and one regression. A missing test cannot count as fixed. An old workflow without a baseline still verifies normally and reports that comparison is unavailable.

### 5. Validate from the installed package

Use a disposable existing project with a duplicate-order defect, an unrelated staged change and an untracked note. Capture a failing case, approve a focused plan, close the session, resume, repair the defect, verify and inspect the summary. Repeat with an additional failing case and confirm the gate stays blocked. Run the same journey without Git and without an assistant.

Run `npm test`, a fresh offline demonstration, the benchmark and packed installation checks. Preserve the six Windows and Ubuntu matrix jobs, browser smoke and Linux isolation. Measure scan time, comparison time and saved state size on a fixed multi-component fixture. Avoid a full repository scan per task or criterion.

**Exit criteria**  The installed CLI demonstrates both outcomes, preserves unrelated edits and resumes without repeating discovery or executing unapproved commands. Observe five first-time users and record where they pause, time to the first useful action and whether they can explain the final result.

## Approved decisions

- Start with inspection and baseline capture as the first delivery. Plan integration and reporting follow once their data contract is tested.
- Allow work on an already failing project while retaining every existing verification and gate requirement.
- Keep the first release local and offline-capable. Defer automatic Git writes, remote scheduling, additional providers, complete language analysis and hosted services.
