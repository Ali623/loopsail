# Bring one coding assistant

Run `loopsail install` in the target directory. The prompt marks executable names found on PATH. The first choice is selectable even if absent. Pick the integration you actually use. A second installation updates only unchanged managed files. Use `loopsail install --agent claude --dry-run` to inspect proposed files and `loopsail configure` to change your choice. Keep uncommitted changes backed up. `loopsail uninstall --dry-run` and `loopsail uninstall --yes` remove managed instructions that still match their recorded hashes. Local workflow data remains.

| Choice | Integration installed when paths are free | Execution |
|---|---|---|
| [Claude Code](https://code.claude.com/docs/en/overview) | CLAUDE.md and `loopsail` and `loopsail-start` skills under `.claude/skills/` | Native planning or experimental managed role |
| [Codex](https://developers.openai.com/codex/) | AGENTS.md and `loopsail` and `loopsail-start` skills under `.agents/skills/` | Native planning or experimental managed role |
| [Gemini CLI](https://geminicli.com/docs/cli/custom-commands/) | GEMINI.md and `.gemini/commands/loopsail-start.toml` | `/loopsail-start` |
| [OpenCode](https://opencode.ai/docs/commands) | AGENTS.md and `.opencode/commands/loopsail-start.md` | `/loopsail-start` |
| [Aider](https://aider.chat/docs/usage/commands.html) | CONVENTIONS.md and `.aider.loopsail-start` | `/load .aider.loopsail-start` |
| [GitHub Copilot CLI](https://docs.github.com/en/copilot/how-tos/copilot-cli/customize-copilot/add-skills) | .github/copilot-instructions.md and `.github/skills/loopsail-start/SKILL.md` | `/loopsail-start` |
| Generic | LoopSail.md | File handoff or custom worker |
| Manual | Local configuration only | Human workflow |

Open your assistant in the project directory and ask it to follow the LoopSail instructions and explain the next action. When instruction files already exist, manually integrate the output from `loopsail instructions`. Skill discovery depends on the client. The CLI works independently. `loopsail doctor` runs a short local version probe for the selected executable. Authentication, native skill discovery and live paid calls have not been verified. A version probe cannot confirm those capabilities.

## Plan, build and review inside your assistant

1. Run `loopsail` in the target directory. After setup, open the selected assistant in that same folder. LoopSail does not start a provider process or handle its credentials for this workflow.
2. In [Claude Code](https://code.claude.com/docs/en/skills), enter `/loopsail-start`. In [Codex](https://developers.openai.com/codex/skills/), mention `$loopsail-start`. For Gemini CLI, OpenCode and GitHub Copilot CLI, enter `/loopsail-start`. For Aider, follow the ask-mode steps below. These are assistant inputs. For generic clients, ask "Read the LoopSail instructions in this project and start planning with me." Include the file from the table if the client needs it.
3. Discuss the goal, constraints and acceptance criteria. The assistant uses the [planning protocol](DRIVERS.md#assistant-planning) to save a brief and then an ordered plan. Review the results with `loopsail next`. You can inspect the structured plan with `loopsail plan`.
4. With shell and edit access, reply directly in chat. Ask for revisions or say "Approve this plan and continue" after reviewing the stories. The assistant uses the displayed revision to guard against stale approval. If the plan changes, review it again.
5. Confirm the feature branch or agree to direct work in a non-Git folder. Authorize the exact check command separately. The assistant implements each task, writes its own work summary, runs checks, repairs failures and reviews the result. A review by the same assistant is a self-review. Ask for independent review before merging.
6. In a new session, say "Continue LoopSail from the saved stage using loopsail next --json." The assistant should resume the current story without repeating approval. When ready it verifies the result and summarizes the report. If the client cannot run commands, use the manual commands in the terminal.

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

Replace claude with codex to use Codex. The configured provider supplies all model roles. Each invocation gets its own process. During a task, QA, security and final review have separate read-only turns. A failure goes back to the same task. The engine executes tests independently. Roles are sequential. The questionnaire can produce the plan locally. For model-led planning start with `loopsail init "Goal" --pause-plan --check "node checks.mjs"`, run the managed command to reach confirmation, inspect, approve and repeat the same command.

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
- The worker receives eligible source text, goals, recent feedback and notes. Inspect what is in scope with `loopsail context --json` before using a remote provider. Scope flags constrain writes, not reads. Network access is possible. Only send projects you have permission to share.
- Managed checks use a separate temporary writable copy of eligible files and the system toolchain. Packages installed inside node_modules, hidden configuration, git history and vendored libraries are unavailable. Input is capped at 384 KiB of eligible source and output capture at 2 MiB. Larger or dependency-heavy projects should use a manual workflow with a human-approved project check. No bypass to unrestricted model writes is automatic.
- If an automated provider blocks, inspect `loopsail next`. Resolve missing credentials or capabilities before retrying. `loopsail answer` resolves a role's question. A cycle already in managed mode keeps its managed checks. Manual work can continue in a separate trusted copy. See the [security policy](../SECURITY.md).
