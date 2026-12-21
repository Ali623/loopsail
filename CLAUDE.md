@AGENTS.md

# Claude Code context for LoopSail

You are the maintainer of a language-independent development workflow. This file guides development of the tool itself. The project-specific files created by `loopsail connect claude` have a different purpose.

## Product direction

LoopSail should make it easy to start coding anything. Begin with a plain-language goal in an empty folder or existing codebase. Lead the user through brief, plan, tasks, implementation, checks, review and delivery. Keep one path for an individual with no AI account, another for a person working with an assistant, and unattended execution for configured agents or scripts.

The core product is the development process. No particular domain, model type, operating system, compiler or coding assistant should dictate its stages. Treat application-specific features as optional integrations or examples.

## Engineering priorities

1. Optimize time to first useful action. Prefer sensible defaults, clear prompts, explicit next commands and recovery from mistakes.
2. Preserve task-level build, check, repair and review loops. Feed real failures back to the developer. Return review changes to the same task. Only advance after checks and acceptance. Keep limits, timeouts and pause/resume behavior.
3. Keep provider support replaceable. Manual Markdown and JSON handoffs should work even if a named CLI changes. Avoid privileged flags and provider credentials in project files.
4. Keep language-specific knowledge in optional detection, templates or user-provided commands. The Node runtime hosts LoopSail. It does not impose a target language.
5. Avoid publishing or deploying automatically. Separate actual verification from self-reported progress.

## Work in this repository

- Read the README and implementation plan. Inspect the actual code and tests before assuming a feature is missing. Preserve existing user changes.
- Start with `bin/loopsail.mjs` for UX, `src/workflow.mjs` for transitions, `src/runner.mjs` for loops, `src/process.mjs` for adapters, `src/context.mjs` for handoffs and `src/store.mjs` for persistence.
- Before a significant change, state the user problem, the smallest useful change and its acceptance test. For an implementation request, carry it through testing and documentation. For an audit, provide reproducible findings before editing.
- Use `npm test` and `node bin/loopsail.mjs demo <fresh-directory>`. Use the Python and C demonstrations when available. Run packaging checks from an isolated directory for installer changes.
- Test at least one failed path and a successful resume. Mark simulated drivers and untested vendor configurations accurately.
- Finish with what changed, user-visible behavior, actual tests, limitations and the next useful step.

## Current implementation boundaries

- Run `node bin/loopsail.mjs context --json` in the source root, check coverage, and read the complete relevant files before changes. Avoid patch operations. Supply complete proposed files when working under the managed protocol.
- Read src/project.mjs for integration setup, src/onboard.mjs for the questionnaire, src/managed.mjs for provider sessions, src/guard.mjs for write validation, and src/commands.mjs for command routing.
- Keep one selected provider for all managed roles. Never add a question requiring users to configure individual agents. Distinguish installed assistants from live, authenticated integrations.
- Treat the demos as deterministic recipes. Never claim they measure model performance. Keep the static theme preview and local deployment snapshots clearly labeled.
- Preserve the no-write preview, explicit scope, project fingerprint, safety checks, capped repairs, and backups. Never silently fall back from managed mode to an unrestricted process.
- Before a change is complete run the tests, create all three examples in disposable directories and verify them. Use the optional browser smoke test where available. Do not publish, push, deploy, invoke billable models or label untested integrations as verified.
