# LoopSail

<img src="docs/loopsail-logo.png" alt="LoopSail logo" width="180">

[![Developer preview](https://img.shields.io/badge/status-developer%20preview-0f766e?style=flat-square)](https://github.com/Ali623/loopsail/blob/main/IMPLEMENTATION_PLAN.md)
[![Node.js 22+](https://img.shields.io/badge/Node.js-22%2B-1e3a5f?style=flat-square)](#get-started)
[![Apache 2.0](https://img.shields.io/badge/license-Apache%202.0-92400e?style=flat-square)](LICENSE)

**Know what passed before you ship.**

A development workflow for people building software with coding assistants.

You start with an idea. A few prompts later, files are everywhere, tests are missing, and a new chat means explaining the project all over again. The hard part is figuring out whether the software actually works.

I built LoopSail to give that process some structure. It helps you plan a project, build it one task at a time, run real checks, review the result and fix what breaks. The workflow history stays in your project, so you can pick up where you left off.

**[Download LoopSail](../../releases)** Â· [Get started](#get-started) Â· [Run the demo](#see-the-loop-in-action) Â· [Assistant setup](#bring-your-own-coding-assistant) Â· [Contributing](https://github.com/Ali623/loopsail/blob/main/CONTRIBUTING.md)

## See the loop in action

Try building a small expense tracker. The first implementation deliberately contains a bug. The API accepts a zero-value expense even though the frontend refuses it.

```bash
loopsail create ledger pocket
cd pocket
loopsail verify
node start.mjs
```

Open the address printed by the server in your browser to use the finished app.

During the build, you will see output like this (shortened from an actual run):

```text
Step 4/30  | check  | local checks
Checking node checks.mjs
Check failed. node checks.mjs failed (exit 1).
201 !== 400

Step 5/30  | fix    | offline recipe
Step 6/30  | check  | local checks
Step 7/30  | review | offline recipe
...
Step 14/30 | final  | local checks
READY | Pocket Ledger
```

The test catches the bug, the workflow returns to the implementation, and the same check runs again. A later review catches incomplete startup instructions. Open `.loopsail-kit/report.html` to see the full history.

> [!TIP]
> You can try the entire workflow offline. No AI account or API key is needed. The demo uses bundled code and scripted repairs, with real HTTP tests. Pocket Ledger stores data temporarily.

## Get started

You need Node.js 22+ and npm.

### Install from GitHub Releases

Open [GitHub Releases](../../releases), choose the release you want, and download `loopsail.tgz` under **Assets**. Open a terminal in your download folder and run

```bash
npm install -g ./loopsail.tgz
```

### Install from source

Run this inside the LoopSail repository.

```bash
npm install -g .
```

Keep the checkout if npm links the package. You can also use `node bin/loopsail.mjs` directly from the source.

Check that everything is working.

```bash
loopsail --help
```

## Change an existing project

Run `loopsail` in a populated folder without an active workflow. Choose **Change this project** to inspect the starting files, describe a defect and record a baseline. You can use Manual with no assistant. A trusted test command runs only after confirmation.

Run `loopsail report --compare` after checks to see how results changed. Individual fixes and regressions require stable case IDs. See [the existing-project walkthrough](docs/WORKFLOW.md#existing-projects) for scripted setup, protection of existing work and a local pull request summary.

## Choose an engineering workflow

For a bug fix, start with `loopsail init "Prevent duplicate orders" --workflow bug --check "node checks.mjs"`. Review and approve the plan, then reproduce the failure before changing the implementation. Use `--workflow feature` to link requirements to tasks or `--workflow refactor` to preserve passing baseline cases. Omit the option for the standard flow.

See [engineering workflows](docs/WORKFLOW.md#engineering-workflows) for examples, manual evidence and recovery.

## Your first project

```bash
mkdir my-project
cd my-project
loopsail
```

Choose a coding assistant or **Manual** with the arrow keys and press Enter. Confirm the files LoopSail proposes to install.

| Your choice | Where to describe your idea |
| --- | --- |
| Claude Code | Open `claude` in the project folder and enter `/loopsail start` |
| Codex | Open `codex` in the project folder and enter `$loopsail start` |
| Gemini CLI, OpenCode or GitHub Copilot CLI | Open the selected CLI and enter `/loopsail start` |
| Aider | Enter `/load .aider.loopsail-start` and share the output of `loopsail planning` |
| Other assistants | Ask your assistant to read `LoopSail.md` and start LoopSail planning |
| Manual | Continue in the terminal with the offline questionnaire |

For example, tell the assistant "I need to track shared purchases and settle up at the end of the month." It asks about your users and constraints, drafts requirements, then uses the plan action to propose architecture, user journeys and testable stories grouped by epic. LoopSail saves the brief and plan locally. You can resume in a new session with the same skill.

### Follow the suggested command

In Claude Code enter `/loopsail` to see the dashboard. In Codex enter `$loopsail`. These commands belong in the assistant chat. You can reopen the dashboard in another session without losing your current story.

| Step | Claude Code | Codex |
| --- | --- | --- |
| Describe the goal and save requirements | `/loopsail start` | `$loopsail start` |
| Design the solution and stories | `/loopsail plan` | `$loopsail plan` |
| Request changes | `/loopsail revise` | `$loopsail revise` |
| Accept the displayed plan | `/loopsail approve` | `$loopsail approve` |
| Implement one story | `/loopsail build` | `$loopsail build` |
| Run task or final checks | `/loopsail check` | `$loopsail check` |
| Repair a failure | `/loopsail fix` | `$loopsail fix` |
| Review the story | `/loopsail review` | `$loopsail review` |
| Verify the finished project | `/loopsail verify` | `$loopsail verify` |

Guided mode pauses after each action. Confirm your feature branch and authorize the test command when asked. With an approved plan and configured automated checks, choose **story** to continue through the current story or **auto** to work through final checks. Both stop for blockers or when a limit is reached. See [execution modes](docs/PROVIDERS.md#execution-modes).

Use **help** for available actions, **next** for guidance, **status** for progress and **report** for evidence. These actions leave the project unchanged. To upgrade, install the new package, run `loopsail configure` in the project, select the same assistant and restart its session.

For Manual mode or a read-only assistant, review the plan with the first command below. Run the second only when satisfied. To request changes instead, use `loopsail revise "Add offline entry"`.

```bash
loopsail next
loopsail approve
```

Check the project folder and branch shown by `loopsail next`. In an existing Git repository, start each feature on a new branch from an up-to-date main branch. For example, run `git switch -c feature/search`. Keep repairs on that branch. You can also work without Git.

Work directly in the project folder. If you use an assistant, ask it to follow the installed LoopSail instructions. If you already have instruction files, review `loopsail instructions` and integrate them yourself.

Follow `loopsail next` throughout development. When a task reaches the check stage, run `loopsail check` with your trusted project tests.

Once automated checks and review are complete, run `loopsail verify`. Inspect the changes, commit the intended files and push your branch. Open a pull request and wait for CI and owner review before merging. [See the branch and file proposal walkthrough](docs/WORKFLOW.md#work-in-your-project-folder).

## What passed?

Run `loopsail report` to see which requirements have review observations. During review, number the criteria in the original brief from 1. For example, if the first criterion requires rejecting zero-value expenses, record the result you observed.

```sh
loopsail done "Reviewed API validation" --criterion "1 POST with amount 0 returned HTTP 400"
```

After final checks, use `loopsail verify` to rerun the configured commands. For a stricter release review, follow it with `loopsail gate`. The gate looks for implementation files and checks that every requirement links to a passing test command. LoopSail recognizes Node test summaries and a [portable results format](docs/WORKFLOW.md#check-limits). It can fail even when the commands pass, for example when a criterion has no linked observation.

If a previous task needs new evidence, preview `loopsail reopen --task T1` at ready. Review the affected tasks before confirming. The gate checks for changed test files. Use [case-level checks](docs/WORKFLOW.md#optional-case-level-checks) with `loopsail gate --strict` to verify that linked test cases still pass.

The offline recipes demonstrate repairs and verification. Their scripted reviews omit numbered observations, so expect a `checks-only` report. See [evidence and CI](docs/WORKFLOW.md#evidence-and-ci) for details.

## How it works

```mermaid
flowchart TD
    A["Idea and onboarding"] --> B["Plan and approve"]
    B --> J["Choose a feature branch if using Git"]
    J --> C["Implement a task"]
    C --> D{"Checks pass?"}
    D -->|No| E["Repair"]
    E --> D
    D -->|Yes| F{"Review accepted?"}
    F -->|No| E
    F -->|Yes| G{"More tasks?"}
    G -->|Yes| C
    G -->|No| H{"Final checks pass?"}
    H -->|No| E
    H -->|Yes| I["Ready for release review"]

    classDef setup fill:#e0eaf5,stroke:#1e3a5f,color:#142b45,stroke-width:1.5px;
    classDef build fill:#d6f0eb,stroke:#0f766e,color:#0b453e,stroke-width:1.5px;
    classDef check fill:#eff4f9,stroke:#64748b,color:#1e293b,stroke-width:1.5px;
    classDef repair fill:#ffedd5,stroke:#b45309,color:#78350f,stroke-width:1.5px;
    classDef ready fill:#0f766e,stroke:#0b5b54,color:#ffffff,stroke-width:2px;
    class A,B,J setup;
    class C build;
    class D,F,G,H check;
    class E repair;
    class I ready;
```

The workflow pauses on missing information, failed checks that exceed the repair budget, or changes that invalidate earlier results. You can resume the same project in another session.

### What comes with it

- **Guided setup.** Make architecture, stack and design choices with recommendations along the way.
- **Project memory.** Keep task progress, decisions and test evidence in local project state. Check whether the current files still match the last verified result.
- **One assistant, several roles.** The experimental managed runner uses separate development, QA, security and review turns from the selected provider. You can choose a second provider for final review.
- **Existing codebases.** Rescue inspects a project. Clean flags duplication, unfinished work and other basic quality issues. Audit flags potential credential literals.
- **Team projects.** Reserve tasks across local Git worktrees and track component revisions.
- **Full-stack projects.** Preview frontend themes and stage verified frontend and backend components separately.

The CLI is written in JavaScript, but your project can use its own language and test commands.

## Bring your own coding assistant

| Assistant | Integration |
| --- | --- |
| Claude Code | Project instructions, `/loopsail start` planning skill, experimental managed execution |
| Codex | Project instructions, `$loopsail start` planning skill, experimental managed execution |
| Gemini CLI and OpenCode | Project instructions and a custom planning command |
| GitHub Copilot CLI | Project instructions and a planning skill |
| Aider | Project instructions and a saved ask-mode command sequence |
| Other assistants | Generic handoff or a custom worker |
| Manual | No AI service needed |

Install and authenticate your assistant separately. For an existing installation, run `loopsail configure` to refresh unmodified files. See [assistant setup](docs/PROVIDERS.md) if the skill is unavailable. Use `loopsail start --questionnaire` for offline planning in a fresh project.

> [!IMPORTANT]
> Managed execution currently requires Linux and Bubblewrap. For larger projects, [focus worker input on a component](docs/PROVIDERS.md#focus-a-managed-run-on-one-component) while retaining checks across eligible files. It checks full-file proposals against authorized paths and file hashes before writing. Live provider integration still needs field testing. See [provider setup and limits](docs/PROVIDERS.md) before enabling it.

## A few things to try

| Example | Command | What it builds |
| --- | --- | --- |
| Pocket Ledger | `loopsail create ledger pocket` | Expense tracker with a separate frontend and API |
| Queue | `loopsail create queue tickets` | Task management HTTP API |
| Hours | `loopsail create hours timesheet` | Python timesheet summarizer |

Run each command from a parent directory using a fresh destination. Walk through each project in the [examples guide](docs/EXAMPLES.md), or run `loopsail benchmark` to reproduce all three offline examples (requires Python 3).

### Commands worth remembering

| Command | Use it to |
| --- | --- |
| `loopsail guide` | Replay the first-project flowchart |
| `loopsail next` | Check your folder, branch and next task |
| `loopsail check` | Run project checks |
| `loopsail verify` | Verify completed work |
| `loopsail report` | Read the development history |
| `loopsail context --scope src` | [List selected files and local imports](docs/WORKFLOW.md#focused-context-for-a-handoff) within a byte budget |
| `loopsail changes --yes` | Save a baseline for later comparisons with `loopsail changes` |
| `loopsail dashboard` | Generate a local HTML dashboard |
| `loopsail rescue` | Inspect an existing codebase |
| `loopsail clean` | Preview potential cleanup work |
| `loopsail audit` | Flag potential credential literals |

Read the [full command reference](docs/WORKFLOW.md) for automation, custom checks and team workflows.

## Where the project stands

LoopSail is a developer preview. The offline examples exercise repair and review cycles. Live planning quality depends on your assistant and the requirements you provide.

Managed assistant compatibility across platforms, semantic code cleanup, remote team coordination and production deployment need more work. The managed runner has source and dependency limits, and automated checks cannot guarantee security. See the [roadmap](https://github.com/Ali623/loopsail/blob/main/IMPLEMENTATION_PLAN.md) and [security policy](SECURITY.md).

## Help shape LoopSail

Try it on a small project you already know. If a command is confusing, a check misses a bug, or the workflow gets in your way, open an issue with a small example and the command you ran. Leave out personal data and credentials.

To test a contribution from a source checkout:

```bash
npm test
npm run benchmark
```

Read [CONTRIBUTING.md](https://github.com/Ali623/loopsail/blob/main/CONTRIBUTING.md) to get involved.

If LoopSail helps you ship something, I'd love to see what you built.

Licensed under [Apache 2.0](LICENSE).
