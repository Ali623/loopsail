# Bring one coding assistant

Run `loopsail install` in the target directory. The prompt marks executable names found on PATH. The first choice is selectable even if absent. Pick the integration you actually use. A second installation updates only unchanged managed files. Use `loopsail install --agent claude --dry-run` to inspect proposed files and `loopsail configure` to change your choice. Keep uncommitted changes backed up. `loopsail uninstall --dry-run` and `loopsail uninstall --yes` remove managed instructions that still match their recorded hashes. Local workflow data remains.

| Choice | Integration installed when paths are free | Execution |
|---|---|---|
| [Claude Code](https://code.claude.com/docs/en/overview) | CLAUDE.md and `loopsail` and `loopsail-start` skills under `.claude/skills/` | Native planning or experimental managed role |
| [Codex](https://developers.openai.com/codex/) | AGENTS.md and `loopsail` and `loopsail-start` skills under `.agents/skills/` | Native planning or experimental managed role |
| [Gemini CLI](https://geminicli.com/docs/cli/custom-commands/) | GEMINI.md and `.gemini/commands/loopsail.toml` | `/loopsail start` |
| [OpenCode](https://opencode.ai/docs/commands) | AGENTS.md and `.opencode/commands/loopsail.md` | `/loopsail start` |
| [Aider](https://aider.chat/docs/usage/commands.html) | CONVENTIONS.md and `.aider.loopsail-start` | `/load .aider.loopsail-start` |
| [GitHub Copilot CLI](https://docs.github.com/en/copilot/how-tos/copilot-cli/customize-copilot/add-skills) | .github/copilot-instructions.md and `.github/skills/loopsail/SKILL.md` | `/loopsail start` |
| Generic | LoopSail.md | File handoff or custom worker |
| Manual | Local configuration only | Human workflow |

Open your assistant in the project directory and ask it to follow the LoopSail instructions and explain the next action. When instruction files already exist, manually integrate the output from `loopsail instructions`. Skill discovery depends on the client. The CLI works independently. `loopsail doctor` runs a short local version probe for the selected executable. Authentication, native skill discovery and live paid calls have not been verified. A version probe cannot confirm those capabilities.

## Plan, build and review inside your assistant

1. Run `loopsail` in the target directory. After setup, open the selected assistant in that same folder. LoopSail does not start a provider process or handle its credentials for this workflow.
2. In [Claude Code](https://code.claude.com/docs/en/skills), enter `/loopsail start`. In [Codex](https://developers.openai.com/codex/skills/), mention `$loopsail start`. For Gemini CLI, OpenCode and GitHub Copilot CLI, enter `/loopsail start`. For Aider, follow the ask-mode steps below. These are assistant inputs. For generic clients, ask "Read the LoopSail instructions in this project and start planning with me." Include the file from the table if the client needs it.
3. Save the brief with **start**, then use **plan** to turn it into ordered stories. Review the saved requirements and acceptance criteria. Request changes with **revise** followed by **plan**. Choose **approve** only for the displayed revision. If it changes, review it again.
4. Confirm the feature branch or agree to direct work outside Git. Run **build**, then **check**. Authorize the exact check command separately. Use **fix** after a failure, then repeat **check**. Use **review** after checks pass. The same assistant performs a self-review. Seek independent review before merging.
5. After the last review use **check** for final checks, then **verify** and **report**. If files changed after testing, **reopen** returns to checks. Use **answer** to respond to a pending question.
6. In a new session, use `/loopsail` or `$loopsail` for the dashboard. The original `loopsail-start` shortcut remains available for discovery. With no shell access, use the manual commands in the terminal.

### Execution modes

The default is one guided action per request. With an approved plan and trusted configured automated checks, you may explicitly select a longer run.

- `/loopsail story` or `$loopsail story` stops after the current story passes review.
- `/loopsail auto` or `$loopsail auto` continues through approved stories and final checks. It does not publish or merge.
- Each invocation allows 40 recorded transitions and three repairs per story. Blockers, stale results and unexpected changes pause work. Review the dashboard before explicitly starting another run.

The assistant calls `loopsail assistant ACTION --json` to validate an action. This read-only CLI command returns suggestions and the workflow revision. For longer runs it also returns a starting revision in `window.from`. The assistant must pass the same starting revision to subsequent requests with `--from N` and to writes with `--mode story` or `--mode auto`. Each write also takes the current `--revision`. The terminal command `loopsail auto --driver` is a separate trusted script interface.

These are instructions to the assistant. A local CLI cannot authenticate who operates your terminal. Keep command permissions under your control. Plan approval does not grant permission to run arbitrary commands or publish work.

For older projects, run `loopsail configure` and select the assistant again. Reload the assistant session. If the project already has a questionnaire plan awaiting approval, use `loopsail revise "Revisit the requirements and split the work into testable stories"` to replace it through the assistant. Existing projects stay in their current stage until you act.

If a skill is missing or the client cannot discover it, ask it to follow the planning section of `loopsail instructions`. When command execution is unavailable, the operator can transfer the JSON as described in the protocol. Never paste secrets into a session. Only share source you are authorized to send. Model usage follows your provider's account settings.

### Reloading project commands

In Gemini CLI, use `/commands reload`. In Copilot CLI, use `/skills reload`. Restart OpenCode from the project root. If you have an older LoopSail installation, run `loopsail configure` first. If you edited the command or skill, LoopSail preserves it and falls back to the instruction file. Review any existing command before invoking it.

### Aider ask mode

In Aider, enter `/load .aider.loopsail-start`. This loads a saved command sequence, switches to ask mode and sends a planning prompt to your configured model. Run `loopsail planning` in another terminal and share the request with Aider. Save each JSON response in a private file outside the project. Run `loopsail planning ../brief.json`, then share the next request and submit the plan the same way. Stop at confirmation and review with `loopsail next`. You control the commands and approval.

## Managed execution

For a project with an agreed scope and approved checks, run the following in a trusted working copy. These example commands assume your selected provider works inside the restricted runtime.

```sh
loopsail install --agent claude --yes
loopsail start --questionnaire "Build a temperature converter with input validation" --type cli --stack JavaScript --check "node checks.mjs"
loopsail approve
loopsail run --scope converter.mjs --scope checks.mjs
loopsail dashboard
```

Replace claude with codex to use Codex. The configured provider supplies all roles by default. To send only the final review to a different supported native provider, add `--reviewer codex` or `--reviewer claude` to `loopsail run`. This shares the supplied source and workflow context with that provider. Repeat the same choice on every resume in this cycle. QA and security stay with the primary provider. Each invocation gets its own process. During a task, QA, security and final review have separate read-only turns. A failure goes back to the same task. The engine executes tests independently. Roles are sequential. The questionnaire can produce the plan locally. For model-led planning start with `loopsail init "Goal" --pause-plan --check "node checks.mjs"`, run the managed command to reach confirmation, inspect, approve and repeat the same command.

### Focus a managed run on one component

For a project with an existing `src/orders` directory and `checks.mjs` test entry point, preview the files the worker will see. Review the local imports as well. Then run the selected provider with the approved project checks.

```sh
loopsail context --scope src/orders --scope checks.mjs --refresh
loopsail run --focus src/orders --focus checks.mjs --scope src/orders
```

For `run`, repeat `--focus` to choose existing source roots. The worker also receives resolved local imports, including files outside those roots. Only `--scope` grants write access. In this example the worker can read the checks and cannot edit them. A new file needs an explicitly focused parent directory and an approved write scope. Every managed file recorded for the current task must remain visible during repairs and review.

The default focused source budget is 96 KiB. Pass the same `--max-bytes` to preview and run for a different budget, up to 393216 bytes. Managed execution stops if a selected file or resolved dependency cannot fit or the selection exceeds 200 files. Unresolved imports are reported as hints. Add missing files explicitly. After a focused run, repeat `--focus` on every resume in that cycle. You can change the selection between tasks.

All roles use the same selection. Preview data is advisory. The runner scans eligible source afresh and checks the whole project fingerprint before accepting a reply. Tests always run on a separate copy of **all eligible files**, including those outside the selection. Inspect inventory exclusions before relying on those checks.

### Try the real isolation path without an AI account

From a LoopSail source checkout on Linux with Bubblewrap and system Node installed, run

```sh
loopsail -C trial init "Double a number" --check "node checks.mjs" --pause-plan
loopsail -C trial run --worker ../examples/managed-worker.mjs --scope double.mjs --scope checks.mjs
loopsail -C trial approve
loopsail -C trial run --worker ../examples/managed-worker.mjs --scope double.mjs --scope checks.mjs
loopsail -C trial verify
```

The first run intentionally exits 1 awaiting approval. This worker proposes complete files in JSON. The first test sees 15 instead of 10. A later reviewer requests coverage for zero. Inspect `loopsail -C trial report` to see both loops.

## Limits

- Managed calls currently use /usr/bin/bwrap on Linux. Containers with restricted namespaces may block this. The provider executable and Node must be visible under /usr, /bin or /opt. User-specific executable paths, dependency folders and private home state are unavailable. Use manual review if the runtime cannot run.
- A fresh home means existing provider logins may be unavailable. The adapter passes only explicitly selected inherited authentication variables for Claude or Codex. Some CLIs require additional setup or do not accept those variables for direct login. Never put keys in flags, checked-in files or task text. Managed calls may cost money.
- The worker receives eligible source text according to the selected focus, goals, recent feedback and notes. Inspect what is in scope with `loopsail context --json` before using a remote provider. Scope flags constrain writes, not reads. Network access is possible. Only send projects you have permission to share.
- Managed checks use a separate temporary writable copy of eligible files and the system toolchain. Packages installed inside node_modules, hidden configuration, git history and vendored libraries are unavailable. The default whole-project worker input is limited to 384 KiB of eligible source. A focused run supports up to 32 MiB across 10,000 eligible files. Individual files over 512 KiB and special files stop managed work. Worker stdout capture is limited to 2 MiB. Larger or dependency-heavy projects should use a manual workflow with a human-approved project check. No bypass to unrestricted model writes is automatic.
- If an automated provider blocks, inspect `loopsail next`. Resolve missing credentials or capabilities before retrying. `loopsail answer` resolves a role's question. A cycle already in managed mode keeps its managed checks. Manual work can continue in a separate trusted copy. See the [security policy](../SECURITY.md).
