# LoopSail engineering status

This file supersedes the earlier concept roadmap for this checkout. The command reference describes the implemented behavior.

| Capability | Delivered here | Still needs validation or development |
|---|---|---|
| Installation | One assistant chooser, detector, managed instruction files, role manifest, switch and uninstall | Live discovery across clients, public registry publication |
| Onboarding | First-run flowchart, planning skills for Claude Code, Codex and Copilot CLI, Gemini CLI and OpenCode commands, Aider ask mode, validated brief and story submissions, offline questionnaires and revision-checked owner approval in command-capable assistant sessions | Live skill discovery and plan quality across clients, personalized visual generation and stack compatibility |
| Execution | Guided actions, provider-specific dashboards, revision checks, bounded story and auto instructions, manual tasks, real checks, review repair loops, checkpoints, controlled complete-file writes, isolated worker fixture | Live Claude and Codex calls, other native workers, broader OS isolation and dependency support |
| Context | Read eligible files, record hashes, restore stale states, stop on input limits | Incremental indexing and large-repository summaries |
| Quality | Clean preview and whitespace repair, Rescue baseline, narrow credential audit | Semantic refactoring, dependency and licence tooling, general security assessment |
| Full stack | Ledger frontend, API, separate component staging, local health observations | Durable production services, authenticated cloud deployments, migration and rollback automation |
| Team | Feature branch guidance, local Git claims and worktrees, plan export, workspace revision and contract labels | Authenticated distributed scheduling, remote synchronization, merge and API compatibility gates |
| Ecosystem | Driver and worker protocols, local reports, browser smoke job and scripted timings | Full plugin SDK, virtual users, background monitoring, comparative benchmarks |

## Recommended release order

1. Run the [release checklist](.github/RELEASING.md) and keep the developer preview label. Verify package name ownership before any publication.
2. Run live, consented smoke tasks with a small project for each named adapter. Log CLI version, OS, authentication path, role handoff, before and after hashes, workflow failures, cancellation and credential handling. Publish compatibility only after a pass.
3. Validate starter onboarding with five new users. Measure time to first useful action, where they pause and whether the plan matches the intended result.
4. Add safe dependency support and bounded context retrieval for large projects. Add independent test policies and make security tools configurable.
5. Exercise a controlled staging service, protected remote claims and a two-repository contract change in disposable environments. Gate all remote operations on owner consent.
6. Extend using documented, reviewed modules. Measure improvements against equal tasks and budgets before making competitive claims.
