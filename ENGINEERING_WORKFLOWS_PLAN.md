# Milestone 3 | Engineering workflows

**Approved implementation plan** based on [the Milestone 2 merge](https://github.com/Ali623/loopsail/commit/8c0f5cb6e628728bb1d04c84b59ad4e053fc383e). See [the workflow guide](docs/WORKFLOW.md#engineering-workflows) for the implemented command syntax.

## Outcome

A developer should be able to select a bug fix, feature or refactor and see what evidence is still needed, why it matters and how to obtain it. The same saved project should give the same answer in a new terminal or assistant session.

Ship one complete bug-fix journey first. Use it to validate the shared rules before adding the other two workflows. Keep existing projects on their current behavior unless their owner explicitly selects a new workflow for a new cycle.

## Where the current engine needs help

| Current behavior | Proposed change |
|---|---|
| [Onboarding](src/onboard.mjs) uses work kind to suggest tasks and notes. | Record the selected workflow separately from questionnaire preferences. Explicit owner selection activates its rules. |
| [Baseline capture](src/baseline.mjs) runs before approval. [Task checks](src/workflow.mjs) send failures to repair. | Recognize a matching baseline failure or run a dedicated reproduction check after approval. Keep the failed result and the repair budget intact. |
| [Comparison](src/comparison.mjs) reports changed outcomes. [Evidence](src/evidence.mjs) links observations to test commands and cases. | Use those records to decide which workflow claims the evidence supports. Explain gaps at the earliest actionable step. |
| [Guided actions](src/actions.mjs), [script drivers](src/runner.mjs) and [managed workers](src/managed.mjs) enter the engine through different paths. | Evaluate the same rule before each protected action. Test both direct commands and automated routes. |

## Owner-facing behavior

Offer an optional workflow choice in the wizard and assistant planning. For scripts, propose `--workflow bug|feature|refactor` on `init`, `start` and `new`. Keep existing `--kind` behavior compatible. A suggestion never selects a workflow. Show the choice, required evidence, permitted commands and known limitations with the plan. Require explicit plan approval for these workflows.

The CLI should distinguish three outcomes.

- **Work can continue.** Show the next action and its reason.
- **Owner input is needed.** Pause automation and identify the missing decision. Never retry a blocked action automatically.
- **Work is reviewed.** Display the evidence level and remaining release blockers. Manual-only work can finish and resume. Automated verification and release still require actual automated results.

Example after a proposed duplicate-order fix

```text
Bug fix | T1 | Review
The duplicate-order test failed before the fix.
The latest run skipped that case.
Next action  Restore the case and run it again.
Release gate  Blocked
```

## Workflow rules

| Workflow | Before implementation | During work and review | Automated release evidence |
|---|---|---|---|
| Bug fix | Record expected and observed behavior, reproduction steps and the affected criterion. Approve the plan. | Reproduce the defect, keep the regression test, fix the cause and review the result. | The identified failing case passes under the same command and environment after the fix and in final verification. |
| Feature | Map each approved criterion to at least one task. Include a relevant failure or boundary case. | Review each task against its assigned outcomes. Preserve earlier tests and record observations. | Every criterion retains a confirmed passing test link. Strict mode also requires identified cases. |
| Refactor | Define observable behavior that must stay stable. Capture a baseline and agree on the protected cases. | Compare each check against the agreed cases. Flag changed tests and behavior changes for fresh review. | All protected cases still pass. Missing, skipped, ambiguous or noncomparable results block the preservation claim. Existing failures still block release. |

### Bug reproduction and recovery

1. Reuse an existing failing baseline case only when the owner links it to the defect, command and criterion. A timeout, missing executable, empty suite or unrelated failing case cannot establish reproduction.
2. If the suite lacks a regression test, allow a test-only preparation step after plan approval. Constrain LoopSail proposals to explicitly authorized test files. Keep independent tests under owner control. Check for changes outside the approved test paths before accepting reproduction evidence.
3. Propose `loopsail reproduce` to run the already authorized check. Save the outcome separately from normal check results. An expected failure remains a failure. Return a structured reproduction status and a clear next action. Never treat a generic nonzero exit as permission to proceed.
4. Bind the record to the cycle, criterion, test ID, command identity, execution environment, source revision and test manifest. Require the reviewed regression test to remain present. Changes to its definition require renewed evidence. If the original state is unavailable, explain the gap and preserve the worktree. Never reset user files to recreate it.
5. A manual developer can record actual steps and observations when exact test identities are unavailable. Keep this evidence labeled manual. A successful aggregate run cannot establish that the specific failing case was repaired.
6. Reproduction attempts must be bounded and persisted. Propose one automatic attempt per approved reproduction request. A mismatch or unexpected pass stops for inspection. Further attempts require an explicit request. Normal check and review failures continue to consume the existing repair budget.

### Feature and refactor boundaries

Use the existing cycle-qualified criterion keys and task IDs. A task may cover several criteria and a criterion may span tasks. Validate the mapping on plan submission and revision. Require full coverage by final review, without forcing a partially implemented criterion to pass in its first contributing task.

For refactors, default to the passing cases in the approved baseline. New tests are allowed. A requirement to change observable behavior belongs in a separate approved feature or bug-fix cycle. If only aggregate counts exist, report the comparison limit and explain how to add case evidence. Never claim behavioral equivalence from unchanged counts.

## Architecture and compatibility

- Add a small, pure policy module with built-in rules. Inputs are saved state, the proposed action and trusted observations. Outputs are a decision, stable issue codes, task and criterion references, reasons and supported next actions. Keep language conventions and provider choices in the existing adapters.
- Keep the current stage machine. Store a versioned workflow selection and any pending reproduction obligation on the cycle. Use the existing history for decisions and results. Archive them on `new`. Old records with no selection retain current semantics. An unsupported policy version should allow inspection and stop mutations with upgrade guidance.
- Apply decisions under the writer lock before spawning a check, writing a proposal or accepting a transition. Cover `done`, `submit`, `apply`, guided automation, custom drivers, managed runs, verification and the gate. If a driver cannot enforce a test-only preparation boundary, pause and offer a scoped handoff.
- Keep the engine in charge of permissions, scope, command lists, approval and budgets. Assistant output may propose mappings and observations. It cannot grant permissions, fabricate test results, select a weaker policy or clear a blocker.
- Reuse the same issues in `next`, assistant routing, reports, dashboard and gate. Preserve existing JSON fields and exit behavior for current commands. Keep source, command output and private paths out of public summaries.
- Invalidate only evidence affected by a plan revision, baseline replacement, changed test, reopened task or environment change. Preserve prior history and repair counts. Respect the existing rule that reopening a task rechecks the remaining tasks in order.

## Implementation and review order

| PR | Scope | Acceptance test |
|---|---|---|
| 1 | Characterization tests, explicit workflow selection, versioned state and shared decision function | Existing fixtures behave unchanged. A selected policy survives restart. Invalid and stale requests cause no writes or command execution. |
| 2 | Bug reproduction, test-only scope, failure matching, repair and release evidence | Run the duplicate-order fixture from a packed install. A matching failure leads to repair without consuming an attempt. A skipped or substituted case blocks approval. Restoring evidence allows completion. |
| 3 | Feature mapping and review obligations | Reject an uncovered criterion, preserve a many-to-many mapping through restart and invalidate outdated links after revision. |
| 4 | Refactor baseline comparison and preservation checks | Equal totals with one missing original case block the gate. An unchanged suite plus a new test passes. |
| 5 | Cross-mode tests, documentation and package verification | Terminal, assistant, managed fixture and custom driver agree on each decision or pause explicitly when unsupported. Manual users can complete all three journeys offline. |

Include guidance and tests in every PR. PRs 3 and 4 can proceed independently after the bug-fix journey establishes the shared contract. Defer security, dependency upgrade and release-specific workflows until these rules have been exercised.

## Release checks

Run `npm test`, fresh offline demos, all benchmarks and the three workflow journeys from a clean packed installation. Include restart after every new checkpoint, malformed results, exhausted budgets, stale revisions, changed branch, existing dirty work and failed writes. Verify all six platform jobs, browser smoke and Linux isolation. Record the results in [HANDOFF.md](HANDOFF.md).

Keep five observed first-time user sessions and consented assistant testing as separate validation work. Record where users pause and whether they can explain the evidence. No live compatibility claims follow from scripted fixtures.

## Approved decisions

1. Use explicit workflow selection for new cycles and preserve legacy behavior by default.
2. Require case-level evidence for automated bug-fix and refactor claims. Allow manual completion with clear limitations.
3. Validate bug fixes end to end before expanding to feature and refactor rules.
