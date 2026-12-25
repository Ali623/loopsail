# Bring one coding assistant

Run `loopsail install` in the target directory. The prompt marks executable names found on PATH. The first choice is selectable even if absent. Pick the integration you actually use. A second installation updates only unchanged managed files. Use `loopsail install --agent claude --dry-run` to inspect proposed files and `loopsail configure` to change your choice. Keep uncommitted changes backed up. `loopsail uninstall --dry-run` and `loopsail uninstall --yes` remove managed instructions that still match their recorded hashes. Local workflow data remains.

| Choice | Integration installed when paths are free | Execution |
|---|---|---|
| [Claude Code](https://code.claude.com/docs/en/overview) | CLAUDE.md and `loopsail` and `loopsail-start` skills under `.claude/skills/` | Native planning or experimental managed role |
| [Codex](https://developers.openai.com/codex/) | AGENTS.md and `loopsail` and `loopsail-start` skills under `.agents/skills/` | Native planning or experimental managed role |
| [Gemini CLI](https://geminicli.com/) | GEMINI.md | File handoff |
| [OpenCode](https://opencode.ai/) | AGENTS.md | File handoff |
| [Aider](https://aider.chat/) | CONVENTIONS.md | File handoff |
| [GitHub Copilot](https://github.com/features/copilot) | .github/copilot-instructions.md | File handoff |
| Generic | LoopSail.md | File handoff or custom worker |
| Manual | Local configuration only | Human workflow |

Open your assistant in the project directory and ask it to follow the LoopSail instructions and explain the next action. When instruction files already exist, manually integrate the output from `loopsail instructions`. Skill discovery depends on the client. The CLI works independently. `loopsail doctor` runs a short local version probe for the selected executable. Authentication, native skill discovery and live paid calls have not been verified. A version probe cannot confirm those capabilities.

## Plan inside your assistant

1. Run `loopsail` in the target directory. After setup, open the selected assistant in that same folder. LoopSail does not start a provider process or handle its credentials for this workflow.
2. In [Claude Code](https://code.claude.com/docs/en/skills), enter `/loopsail-start`. In [Codex](https://developers.openai.com/codex/skills/), mention `$loopsail-start`. These are assistant inputs. For other clients, ask "Read the LoopSail instructions in this project and start planning with me." Include the file from the table if the client needs it.
3. Discuss the goal, constraints and acceptance criteria. The assistant uses the [planning protocol](DRIVERS.md#assistant-planning) to save a brief and then an ordered plan. Review the results with `loopsail next`. You can inspect the structured plan with `loopsail plan`.
4. Request changes with `loopsail revise "Explain account isolation"` and invoke the skill again, or personally run `loopsail approve`. Keep authority over trusted check commands and control which commands your assistant may run. A local CLI cannot authenticate who operates your terminal.

For older projects, run `loopsail configure` and select the assistant again. Reload the assistant session. If the project already has a questionnaire plan awaiting approval, use `loopsail revise "Revisit the requirements and split the work into testable stories"` to replace it through the assistant. Existing projects stay in their current stage until you act.

If a skill is missing or the client cannot discover it, ask it to follow the planning section of `loopsail instructions`. When command execution is unavailable, the operator can transfer the JSON as described in the protocol. Never paste secrets into a session. Only share source you are authorized to send. Model usage follows your provider's account settings.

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
