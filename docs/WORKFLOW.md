# Using LoopSail

Commands operate in the current folder. Use `loopsail -C "path to project" next` to work elsewhere. Install, start or init can create a missing project root. `demo` creates a dedicated sample folder.

| Need | Command |
|---|---|
| Start or resume interactively | `loopsail` |
| See the assistant handoff | `loopsail start` after choosing an assistant |
| Use the offline wizard | `loopsail start --questionnaire` |
| Inspect the assistant planning request | `loopsail planning` |
| Read a completed plan as JSON | `loopsail plan` |
| Discover common stack markers without running anything | `loopsail detect` |
| Describe the goal and your preferences | `loopsail init "Goal" --stack "Any language" --check "command"` |
| See the current role, evidence and next action | `loopsail next` or `loopsail handoff` |
| Inspect the current state programmatically | `loopsail status --json` |
| Finish the brief | `loopsail done "Who needs what" --criterion "What works"` |
| Create a plan | `loopsail done "Design approach" --task "First change" --task "Second change"` |
| Confirm or revise a plan when `--pause-plan` was selected | `loopsail approve` or `loopsail revise "Feedback"` |
| Finish building or repairing the current task | `loopsail done "What changed"` |
| Run the checks when due | `loopsail check` |
| Supply the full check list, retaining earlier commands after acceptance | `loopsail check --check "command one" --check "command two"` |
| Provide manual evidence when no commands are configured | `loopsail check --manual "What was observed"` |
| Complete review or return for repairs | `loopsail done "Review evidence"` or `loopsail fix "Specific issue"` |
| Store a decision or answer a pending question | `loopsail note "Decision"` or `loopsail answer "Reply"` |
| Inspect history | `loopsail report` or `loopsail report --json` |
| Verify completed work | `loopsail verify` |
| Recheck changed files | `loopsail reopen` at review, final or ready, then `loopsail check` |
| Preview rechecking earlier work | `loopsail reopen --task T1` at ready |
| Require identified passing test cases | `loopsail gate --strict` |
| Start another goal in the same project | `loopsail new "Next improvement"` when ready |

## Work in your project folder

1. Run `loopsail guide` for the workflow overview and `loopsail next` after planning. Check the displayed project folder. With `-C`, relative proposal paths use that folder as their starting point.
2. If you use Git, review `git status` first. From your up-to-date default branch, run `git switch -c feature/search` with a fresh name. This keeps the same working folder. The optional team worktree command creates a separate checkout.
3. Edit files there, or apply an assistant's complete-file proposal as shown below. Managed runs write approved changes here and use an isolated copy for checks.
4. Follow `loopsail next` through checks, repairs and review. For a manual-only project, record what you observed. To add automated checks at the final or ready stage, reopen the task first.
5. After automated verification, review `git status` and `git diff`. Commit only intended files, push the branch and open a pull request into the default branch. Wait for required CI and owner review. LoopSail leaves Git operations to you.

### Apply a proposal during a build or repair

Save the proposal outside the project so it does not change the source fingerprint. For a proposal saved one folder above the project that changes only files in `src`, run these commands from the project folder.

```sh
loopsail apply ../proposal.json --scope src
loopsail apply ../proposal.json --scope src --yes
git status
git diff
```

The first command previews paths. Inspect the proposal contents and destination before running the second command. Inspect new files separately because Git omits untracked files from the diff. Then run `loopsail done "Describe what changed"`. Use `loopsail submit` for stage responses without file edits.

## Automation

```sh
loopsail run --scope src --scope tests --max-steps 25 --max-fixes 3 --timeout 300
```

The runner uses a fresh process for every agent action. Roles inherit the chosen provider by default. You can explicitly choose a second provider for final review with `--reviewer`. Read [provider setup and limits](PROVIDERS.md) first. The runner continues automatically until ready, blocked, or out of budget. Automated mode needs a real check command. Add one with `--check`. Repeating the option supplies several checks in order. Check commands persist between sessions. The installer records the project choice.

- By default a run gets 40 steps and each task gets three automatic repairs. The maximums are 500 steps, 30 repairs and 3,600 seconds per process. These are execution limits, not spending caps.
- A repair counts when the developer supplies a valid completion. A failed check keeps the same task active. The repair counter persists when switching agents. Inspect the cause before raising `--max-fixes`.
- If the agent needs information, use `loopsail answer`. If the plan needs confirmation, use `loopsail approve` or `loopsail revise`. Resume with `loopsail run --scope src` or a driver.
- On interruption, inspect the working tree for partial edits before retrying. If a stale writer lock remains, check that the recorded process is gone and no runner is active before removing only `.loopsail/writer.lock`.
- A nonzero check exit is a failure, even if an agent claims success. A zero exit carries only the guarantees of that check. Configure your test runner to fail on missing tests if that matters.

### Execution across features

Applying cleanup requires at least one selected `--scope` path; only matching files are eligible for edits. The passing baseline and retest still apply.

After a managed run, `loopsail new` keeps checks isolated. Choose the provider or worker and write scopes again when you run the next feature. A configured provider remains available. Host checks, trusted drivers, cleanup writes and rescue commands with checks are blocked while managed. Read-only rescue is still available.

Only the operator should change this boundary. At the brief stage before planning, inspect `loopsail execution host`. Review the discarded commands and account permissions. If you want host execution, use the displayed confirmation with its exact revision. This clears inherited commands. Supply fresh trusted commands when checks are due. Earlier projects that inherited commands from a managed cycle may also require isolation.

## Choosing checks

LoopSail accepts an executable plus arguments. It never evaluates command text returned in an agent response. For pipelines or shell-specific operations, put the logic in a project script you review and call that script. Command-line values can also be JSON arrays, for example `--check '["python","tools/check files.py"]'` on a POSIX shell. Repeated flags are preferable to shell chains.

| Project | Possible checks, with the appropriate tools installed |
|---|---|
| JS or TypeScript | `npm test`, `npm run build` |
| Python | `python -m pytest` |
| Go | `go test ./...` |
| Rust | `cargo test` |
| Java or Kotlin | `mvn test` or `gradle test` |
| .NET | `dotnet test` |
| C or C++ | `make test` |
| Ruby | `bundle exec rspec` |
| PHP | `php vendor/bin/phpunit` |
| Swift or Flutter | `swift test` or `flutter test` |
| Other or mixed stacks | Supply your own test executable, interpreter or multiple checks. |

These are examples, not claims that every toolchain has been tested. On Windows, LoopSail rejects `.cmd` and `.bat` check launchers while keeping `shell: false`. Prefer the underlying native executable or an explicit interpreter. A reviewed project script or explicitly configured trusted shell command can handle shell-specific work. The CLI handles npm installed alongside Node.

## Exit codes

0 means the requested command completed. 1 means a failed check, a pause, or a workflow block. 2 means invalid command input, setup or file access. Informational commands can succeed even on a failed task. For CI, use `loopsail verify` and supply the trusted local state separately if it is not in the checkout.

## Three deterministic demonstrations

Use different, empty output directories.

```sh
loopsail demo js-example
loopsail demo py-example --lang python
loopsail demo c-example --lang c
```

JavaScript uses Node. The Python demo uses `python3` on Unix or `python` on Windows with bytecode generation disabled. The C demo uses a Unix-like C compiler exposed as `cc` and runs the compiled test. All demos use a scripted driver, real files and local checks. They do not measure a coding provider's capabilities.

## Existing projects

Run `loopsail` in a project you already started. New projects store progress in `.loopsail`. LoopSail can resume a compatible `.edai/workflow.json` in its existing folder, including its writer lock. If both folders exist, the new folder takes priority. Check any earlier agent instructions for old command names before asking an agent to resume.

### Inspect before making changes

In a populated folder choose **Change this project** or **Normal setup**. The first path previews eligible files and local Git status before installation. Give the goal, an optional starting file and a trusted command, or describe a manual observation. Choose your assistant or Manual. Confirm installation and baseline separately. A new terminal resumes from saved state without repeating checks.

For read-only inspection, run `loopsail rescue --json` or `loopsail rescue --scope src/orders.mjs`. The latter follows local imports and adds direct callers, including candidate tests, within the context budget. These hints do not authorize writes or sharing. Review the unresolved and omitted counts. Top-level directories are possible components. Git renames appear as removal and addition. Each Git list displays up to 100 eligible paths. Counts include excluded entries. Submodule worktrees are ignored. Missing Git, permission failures and oversized results are reported as unknown. No repository is reported as absent.

### Capture the baseline from the terminal

Use a trusted checkout. This example assumes a project with an existing Node test suite. Choose a working branch before recording the baseline.

```sh
loopsail init "Reject duplicate orders" --existing --check "node --test"
loopsail baseline --scope src/orders.mjs
loopsail baseline --scope src/orders.mjs --yes --revision PREVIEW_HASH
loopsail next
```

Replace PREVIEW_HASH with the revision from the preview. Keep all other arguments identical. Use `--managed` on both baseline commands for Linux isolation. Without that flag a fresh local project runs checks as your account. Managed projects remain isolated. If no check commands are configured you can use `--manual "Observed duplicate orders"` instead. To add a baseline to a workflow already at brief, plan or confirm, preview `loopsail baseline` there. In that case the first capture is the earliest available snapshot.

A failed starting check returns exit 1 and saves the observed result. Later commands are marked unrun. Inspect the failure, plan the repair and approve the plan explicitly. A baseline never excuses a failure or replaces later checks. Capturing again before approval requires a new preview and records the replacement. If checks change the source or Git state, inspect the edits before retrying. Capture discards that result and leaves an earlier baseline intact. Trusted command side effects are not rolled back.

### Protect existing work

Review any changes since capture with `loopsail baseline review`. Confirm with the displayed revision only after checking the branch, files and Git index. This acknowledges drift without replacing the original test results. Resolve conflicts before automated work. If Git inspection is unavailable, restore access before allowing automated writes.

To permit a whole-file edit to a file already modified on arrival, preview `loopsail baseline allow --scope src/orders.mjs`. Repeat with `--yes --revision PREVIEW_HASH` to allow that exact path at the reviewed snapshot. Repeat the scope option for multiple files. Ordinary proposal scope, source revision, file hashes and protected-test checks still apply. The unrestricted script driver cannot implement a change over known dirty work. Human editors and explicitly authorized project commands remain responsible for their own changes.

### Compare and prepare a review

Use `loopsail report --compare` after a check, including a failed one. Add `--json` for the setup delta, later changed files, overlaps and command results. The dashboard also compares results. The [case-level format](#optional-case-level-checks) distinguishes fixed, regressed, still failing, newly failing and missing or skipped cases. Aggregate counts alone cannot identify a fix. Different environments, missing commands or ambiguous cases limit comparison. Changes can come from independent editors. File tracking cannot determine authorship.

Run `loopsail report --summary --public-goal "Reject duplicate orders"` for a local summary with reviewed task and file counts, case outcomes and risks. By default the stored goal, paths, command arguments, case names, notes and logs stay out of this summary. Review any public description yourself. No GitHub operation runs.

## Engineering workflows

Choose a workflow at the start of a cycle with `--workflow bug`, `--workflow feature` or `--workflow refactor`. Use the option with `init`, `start "Goal"`, the first `planning FILE` submission or `new "Goal"`. The existing-project wizard and custom questionnaire offer the same choice. The standard flow remains available. The questionnaire's `--kind` only changes suggestions.

Every selected workflow pauses for approval. Review `loopsail next --json` for the revision, plan, checks and applicable requirements. Configure trusted commands before approval, using `init --check` or a reviewed baseline. Approval fixes the command list and host or managed execution for that cycle. Use `baseline --managed` before approval for managed checks. Manual completion remains possible when no automated checks are configured. It cannot pass the release gate.

### Bug fix

For example, start in a project where the trusted check reports stable case IDs. The check below must emit a portable case named `duplicate` linked to criterion 1.

```sh
loopsail init "Prevent duplicate orders" --workflow bug --check "node checks.mjs"
loopsail done "Checkout" --criterion "Two submissions create one order"
loopsail done "Test repeated submission and fix order creation"
loopsail approve --criterion 1 --steps "Submit twice" --observed "Two orders" --expected "One order" --scope checks.mjs
loopsail next --json
```

Before fixing the implementation, prepare the regression test. Repeat `--scope` on approval for each exact test file that may change. Omit it if the test is already present. The usual proposal, dirty-file and independent-test rules still apply. Inspect the test before executing it. Test paths are classified by naming conventions. An approved script runs with the selected environment's permissions. Host checks and direct editors can change files outside LoopSail's control.

Replace N with the current workflow revision. To reuse an unchanged captured baseline, append `--baseline`. To run one fresh attempt, use the command as shown.

```sh
loopsail reproduce --revision N --check-number 1 --case duplicate
```

An example of the failing check's output follows.

```text
LOOPSAIL_TESTS {"version":2,"cases":[{"id":"duplicate","status":"failed","criteria":[1]}]}
```

An automated attempt exits 1 even when the expected failure is recorded. Inspect `matched`, `reason` and `next`. A match requires the identified failure with a valid report and a normal test failure exit (1 or a reported failure on exit 0). A timeout, generic error or unexpected pass leaves implementation paused. Inspect the result and request another attempt explicitly using the fresh revision. Attempts stay separate from ordinary check results and repair counts.

When a stable ID is unavailable in guided mode, record actual observations with `loopsail reproduce --revision N --manual "Two saved orders after submitting twice"`. This leaves a release blocker. Configured checks still run.

After a match, fix the implementation, use `done`, `check`, `done "Reviewed" --criterion "1 One saved order"` and the final `check`. Run `verify` and `gate`. Every passing run must retain the identified passing case, command and criterion. LoopSail compares eligible test files by hash because reports cannot reliably locate the definition of a case. New files are allowed. Restore changed tests or renew evidence using the original pre-fix source, branch, authorized paths, command and case. Save your changes first. Reopen reviewed work before renewal and reapply the fix yourself afterward. LoopSail never restores the old source for you. If it is unavailable, the original claim remains blocked.

### Feature

```sh
loopsail init "Export orders" --workflow feature --check "node checks.mjs"
loopsail done "Export" --criterion "Valid CSV" --criterion "Reject an empty selection"
loopsail done "Export design" --task "Encode CSV" --task "Add download" --map T1=1 --map T2=1,2 --boundary "No orders selected"
loopsail approve
```

Supply one map per task. In JSON use a numeric `criteria` array on each task or assistant story and a top-level `boundary`. Each criterion must appear at least once. Revise the plan before approval to change the mapping. Review only assigned criteria. Record an observation by the last contributing task, even when an earlier task already has an observation. For the example, T2 needs both 1 and 2. A normal gate requires confirmed test links. Strict mode also checks the case IDs.

### Refactor

Choose `--workflow refactor`, describe observable behavior in the brief, then preview and confirm `loopsail baseline` before approving. Inspect the protected case list and comparison limits. Each passing baseline case must still pass under its original command and execution mode at every check and verification. Additional tests are allowed. Changed definitions require restoration. Plan intended behavior changes in a separate cycle. Existing failures still need repair. Aggregate-only, ambiguous or manual baselines cannot establish preservation for release.

### Resuming

Use `loopsail next` to see the reason for a pause and `loopsail report --json` to inspect local records. The versioned policy is archived on `new`. Select the next workflow explicitly. Unknown versions allow inspection and require an upgrade for workflow changes. Keep local records private. Use `report --summary` to preview a smaller shareable summary.

## Setup and product commands

For one continuous setup, run `loopsail` in a fresh project folder and confirm the proposed settings. Use the arrow keys or a number to highlight an option, then press Enter. During the questionnaire, use `b` to go back or `q` to save and quit. Run `loopsail` again to resume. Narrow terminals use numbered prompts. Set `NO_COLOR=1` to disable color.

After choosing an assistant, open it in your project folder. Use [the planning skill or project instructions](PROVIDERS.md#plan-inside-your-assistant). Run `loopsail start "Goal"` to seed a brief with an optional `--stack` or trusted `--check`. The assistant continues from your saved goal. LoopSail requires your approval before implementation. The plan is stored in private workflow state.

To separate setup from planning, run `loopsail install` and then `loopsail start` to see the handoff. Manual mode and saved questionnaire sessions continue in the offline wizard. Use `loopsail init` for the original, smaller goal and test-command workflow. If a workflow exists, running the CLI without arguments displays the next step.

For a locally generated plan use the following command. Supplying questionnaire options such as `--type` or `--team` also selects the local template for compatibility with existing scripts. The first argument is your goal. Quote text containing spaces. Projects created with start always wait for approval.

```sh
loopsail start --questionnaire "Manage a community garden" --type web --team small-team --theme minimal --data private --login required --repos single --check "node checks.mjs"
```

| Flags | Choices |
|---|---|
| --team | solo, small-team, organization, community |
| --kind | app, feature, bug, rescue, cleanup, release |
| --type | web, api, cli, mobile, desktop, library, embedded, other |
| --mode | guided, developer, autonomous |
| --repos | single, multiple |
| --architecture | modular, services, serverless, existing |
| --theme | professional, minimal, dark, creative, reference |
| --data and --login | private, public, sensitive, unknown and required, none, external |
| --review | owner, peer, protected-branch |
| --hosting and --ops | later, local, managed, self-hosted and later, backups, monitoring, both |
| --features, --budget, --stack | Plain text |

Review and hosting preferences are planning inputs. Configure actual protection and identity rules with your hosting provider. Type-specific defaults are heuristics. The visual preview is a sample layout. A reference theme uses neutral styles until you provide design guidance to your developer.

## Existing projects and recovery

- `loopsail rescue` inspects text without executing repository code. To include real baseline commands use `loopsail rescue --check "npm test" --json` in a trusted working copy. A failing command stops subsequent checks. Inspect the result, then start with `--kind rescue` and your chosen goal.
- `loopsail clean` lists likely cleanup work. The only built-in automatic change is trimming trailing whitespace from selected source formats. Inspect findings because whitespace can matter inside strings. Run `loopsail clean --apply --yes --scope src --check "npm test"` only on a trusted copy. It requires a passing baseline and retest, and attempts to undo its own edits on failure. Review duplicate files and weak tests manually.
- `loopsail audit` checks a narrow set of secret patterns. It is not a dependency, licence or comprehensive application security scanner. Add appropriate tools through trusted test commands.
- `loopsail rollback --yes` reverts the latest complete-file transaction if its files are unchanged. `loopsail recover --yes` reverses a pending transaction. Neither restores changes by external tools or a full database. Back up files first. `loopsail unlock --yes` checks the recorded local PID before removing a stale workflow lock.
- `loopsail dashboard` writes a local HTML snapshot. Refresh it after changes. `loopsail share` prints only selected plan fields. Inspect them for sensitive business details. `loopsail review` includes the active task, check evidence, alerts and rescue findings.
- `loopsail monitor http://127.0.0.1:4174/health` makes a single local health request and records a deduplicated alert on failure. `loopsail alert "Investigate the last failed import"` records a manual observation. Review these before creating follow-up work. No background service, automatic repair of production systems or outbound notification is enabled.

## Working with a team

From a Git repository with a commit, claim a task in the common Git directory and create a linked branch. Paths are created next to your checkout.

```sh
loopsail team claim --id T1 --owner sam
loopsail team worktree --id T1 --owner sam
loopsail team list
loopsail team release --id T1 --owner sam
```

The claim file is created exclusively, so two linked worktrees cannot both claim the same ID. Owner labels are cooperative. They are not authenticated. Branch cleanup, merge review, distributed claims and host permissions remain with the team. Share the output of `loopsail share` in your issue or pull request. Never commit raw local workflow files.

For separate components register each checkout on this machine. Use absolute or relative paths to trusted local directories.

```sh
loopsail workspace add --id web --path ../web --contract orders-v1
loopsail workspace add --id api --path ../api --contract orders-v1
loopsail sync
```

Sync prints fingerprints and Git revisions and flags differing declared contract labels. It does not fetch, push, merge or validate actual API schemas. Add an executable contract test before releasing. Each project runs its own workflow.

## Component staging

After verification, run `loopsail deploy frontend` and inspect the file list. Add `--yes` to create a local, content-addressed staging copy. Repeat for backend. This is a conservative handoff for small, plain-text component directories. Hidden, binary, large, generated and secret-like files stop staging. The target directory must be directly under the project root. There is no remote upload or production deployment. Use an independently authorized release pipeline for real environments.

## Evidence and CI

Number brief criteria from one in their original order. At review, attach observations for each demonstrated outcome. Repeat the flag as needed.

```sh
loopsail done "Reviewed storage" --criterion "1 Save test persisted the record across restart"
loopsail report --json
loopsail verify
loopsail gate
```

JSON review responses may include `"evidence":[{"criterion":1,"detail":"Save test persisted the record across restart"}]`. Review observations are claims. In `loopsail report --json`, each observation includes the commands that ran before that task review. Each observation also records the selected test command and checked revision when linked. When exactly one test command supports the criterion, LoopSail selects it automatically. For multiple matches use `--criterion "1@2 Save test passed"` or include `"check":2` in the evidence item to select the second configured command for criterion 1. Both numbers start at 1. A new review replaces that task's links. Older records without links still load. Bare `loopsail reopen` revisits the current task.

### Repair evidence for earlier tasks

At ready, run `loopsail report` and find the earliest affected task. For example, run `loopsail reopen --task T1` to preview all tasks from T1 onward. Inspect the list and run the printed confirmation with its revision. If it is stale, preview again. Previous reviews remain in history. Earlier approvals, repair counts and trusted commands are retained.

For a previously manual Node project, authorize a trusted check such as `loopsail check --check "node --test"`. Review the result and link the appropriate criteria. Follow `loopsail next` for each later task. They resume at checks, with repairs only as needed. Finish final checks, verify and run the gate. Managed projects continue through `loopsail run`.

Each automated review records the eligible test paths and hashes plus the independent test baseline. The gate blocks approval if a previously reviewed test file was edited, renamed, removed or excluded. Adding a separate file is fine. Adding tests inside an existing file can require another review. The inventory uses filename conventions and excludes private, generated, large and binary inputs. Older reviews without inventories receive a command-only advisory. Inspect the structured `issues` in gate output or `evidence.issues` in the JSON report.

Use `loopsail report --json` to inspect `evidence.readiness` and `evidence.missing`. The latter lists criterion numbers without observations on accepted tasks. `evidence.uncovered` includes observations without a matching passing final test. Keys such as `C1-R2` identify the cycle and brief position. Recheck numbering after revising a plan.

| Readiness | Meaning |
|---|---|
| `incomplete` | Work remains before the ready stage. Follow `loopsail next`. |
| `stale` | Files changed since checks. Reopen, check and review again. |
| `manual-only` | Final acceptance used a manual observation. Automated verification requires a command. |
| `unverified` | The ready record lacks final results and manual evidence. |
| `checks-only` | Final results exist but one or more criterion links are missing, or there are no criteria. |
| `reviewed-with-evidence` | Each criterion has a review observation linked to a test command that also passed the final run. The gate can still find blockers. |

Run `loopsail verify` first and stop if it fails. Success refreshes saved results and advances the workflow revision. Refresh `loopsail next --json` before a revision-checked action. Then run `loopsail gate` in the same trusted checkout. It reads saved results and scans files without rerunning tests. The gate looks for at least one nonempty implementation candidate using file names and paths. This heuristic can misclassify unconventional projects. Exit 1 indicates missing implementation files, missing links, missing automated checks before task acceptance, stale or incomplete work, missing or failed final results, blocking findings or weak assertions. Inspect `blockers` and `missing` in the JSON output. Review scan exclusions separately with `loopsail context --json`. Neither command deploys software.

### Check limits

After a task is accepted, keep every existing check command when adding checks in that cycle. Repeat `--check` for each one. If a passing local check changes tracked inputs, inspect the changes and repeat the check. For final checks, reopen first.

LoopSail reads Node test summaries as output arrives, including skipped and TODO counts. Other test tools can emit this single line from a trusted wrapper after deriving counts from actual test results.

```text
LOOPSAIL_TESTS {"total":3,"passed":2,"failed":0,"skipped":1,"criteria":[1,2]}
```

Total must equal passed plus failed plus skipped. Count pending cases as skipped. Include only demonstrated brief criterion numbers. Omit criteria for a suite with no explicit mapping. A failing command, malformed structured summary, reported failure or recognized suite without a pass stops the check. Limit each summary to 8,192 characters and each stream to 100 summaries. Unrecognized output can still indicate a successful build or lint command. It cannot provide a test link for the gate.

### Optional case-level checks

Run `loopsail gate --strict` to require at least one identified test link for each criterion. All previously linked cases must still pass for that criterion under one matching command. Missing, skipped, reassigned or ambiguous cases block the strict gate. Ordinary aggregate summaries continue to work with the default gate.

A trusted runner can emit a case summary in place of its aggregate summary.

```text
LOOPSAIL_TESTS {"version":2,"cases":[{"id":"sum.positive","status":"passed","criteria":[1]}]}
```

Use up to 100 cases per line within the same 8,192 character limit. IDs must be unique within the command. Use 1 to 120 ASCII letters, numbers, dots, underscores, slashes or hyphens. Status is passed, failed or skipped. Use a list of distinct criterion numbers from 1 to 30. A case with no links uses an empty list. Counts come from the case outcomes.

For Node, copy the packaged [reporter](../examples/node-reporter.mjs) to your project as `reporter.mjs`. Give tests stable names such as `R1 sum.positive` and `R2 sum.negative`. Run `node --test --test-reporter=./reporter.mjs` as a trusted check from the first review. Only matching names contribute case evidence. Check failures still stop the command. Keep independent tests in CI because the runner supplies these claims.

### Independent tests and recovery

Keep owner tests under `independent-tests/` before initialization. LoopSail records a baseline and refuses whole-file proposals there. Store generated files elsewhere. After a deliberate change, review the diff and run `loopsail protect`. Only after inspection, use the displayed command with `--yes --revision HASH`. The hash must still match. Approving a change during review, final checks or ready reopens the task. Existing workflows with independent tests and no baseline need this approval once.

After an interrupted proposal, inspect local edits before `loopsail recover --yes`. Recovery keeps committed files when the workflow records the same transaction ID. Otherwise it restores the prior files. Conflicting edits stop recovery.

### Decisions and dependencies

Use `loopsail decision "Keep exports compatible with the original CSV schema"` to carry an agreed constraint across sessions and cycles. Handoffs include up to 30 unique decisions of at most 1,000 characters each, alongside the six latest notes. Keep secrets out of both.

In planning JSON, stories can supply `"depends":["T1","T3"]` for distinct earlier tasks, or `"depends":[]` for independent work. Omit the field for sequential defaults. List prerequisites first. Execution remains serial.

### External findings

Pipe one JSON document to `loopsail gate -`. Use the current revision from `loopsail context --json` and keep reports outside the project. Example format

```json
{"version":1,"revision":"SOURCE_HASH","findings":[{"severity":"block","message":"Browser checkout failed"}]}
```

Use `review` for advice and `block` to fail the gate. Supply at most 500 findings with a nonblank message of up to 500 characters each. The input limit is 524,288 JavaScript string units. Results apply only to this invocation. Extensions can only add findings. A malformed or stale report fails with exit 2. LoopSail never executes report content.

### Focused context for a handoff

For a project with an entry point at `src/main.mjs`, start with a file list. Add `--yes` to save the private index for later lookups. Inspect the selection before including code.

```sh
loopsail context --scope src/main.mjs --yes
loopsail context --scope src/main.mjs --max-bytes 65536 --source --json
```

Repeat `--scope` to include another file or directory. Requested roots come first, followed by local imports in breadth-first order. The `via` field identifies the first importing file. Whole files must fit the remaining UTF-8 byte budget. The default is 96 KiB and the maximum is 384 KiB, with up to 200 files. JSON metadata and escaping add overhead. Narrow the scope or request an omitted file separately if it fits.

The index checks directory entries and file metadata on each invocation. It reuses hashes and dependency hints for unchanged eligible files. `--refresh --yes` rebuilds and saves the index. Source output rereads selected files and validates their hashes. A scope limits the selection, not the initial project scan. Imported files can fall outside the starting directory.

Import hints cover relative JavaScript and TypeScript module paths, quoted C/C++ includes and simple relative Python imports. They are approximate. Comments can produce false matches. Aliases, packages and computed paths may be missed. Each file contributes up to 128 distinct hints. Inspect `omitted` for files skipped by limits, `unresolved` for unmatched hints and `excluded` for entries skipped during traversal. A skipped file's own dependencies are not expanded.

Focused output has a null revision. Use `loopsail context --json` without a scope for proposals and external findings. Use [managed focus](PROVIDERS.md#focus-a-managed-run-on-one-component) for larger projects. The runner builds a fresh selection and verifies against all eligible inputs.

### Change tracking and local recovery

Run `loopsail changes --yes` to save a private baseline of paths and hashes. Use `loopsail changes --scope src` to list differences. Scoped comparisons skip unrelated subtrees and return a null revision because they cannot certify the entire tree. Use an unscoped inventory when submitting proposals. A disappeared path may have become excluded. The baseline does not change the managed input limit.

After staging two distinct versions of a component, preview `loopsail restore-stage frontend`. Repeat with --yes to switch the local pointer to the previous snapshot after checking its hash. This leaves source files and running services untouched.
