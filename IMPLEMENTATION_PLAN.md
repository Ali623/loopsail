# LoopSail engineering status

Read [the engineering handoff](HANDOFF.md) for completed work and validation limits. The [reliability plan](WORKFLOW_RELIABILITY_PLAN.md) merged in PR #12, the [existing-project plan](EXISTING_PROJECTS_PLAN.md) in PR #13, and the [engineering workflows plan](ENGINEERING_WORKFLOWS_PLAN.md) in PR #14. The accepted [platform confidence and first-use validation](PRODUCT_IMPROVEMENT_PLAN.md) milestone is in progress on a feature branch; hosted matrix results and user sessions are pending.

This file supersedes the earlier concept roadmap for this checkout. The command reference describes the implemented behavior.

| Capability | Delivered here | Still needs validation or development |
|---|---|---|
| Installation | One assistant chooser, detector, managed instruction files, role manifest, switch and uninstall | Live discovery across clients, public registry publication |
| Onboarding | First-run flowchart, planning skills for Claude Code, Codex and Copilot CLI, Gemini CLI and OpenCode commands, Aider ask mode, validated brief and story submissions, offline questionnaires and revision-checked owner approval in command-capable assistant sessions | Live skill discovery and plan quality across clients, personalized visual generation and stack compatibility |
| Execution | Guided actions, provider-specific dashboards, revision checks, bounded story and auto instructions, manual tasks, real checks, managed execution continuity, targeted task rechecks, regression command retention after acceptance, command-linked review observations, protected test baselines, optional final reviewer, review repair loops, checkpoints, journaled file and workflow commits, isolated worker fixture | Live Claude and Codex calls, other native workers, broader OS isolation and dependency support |
| Context | Index eligible files incrementally, follow local import hints within byte limits, focus managed roles while checking all eligible files, prune unrelated subtrees in scoped comparisons, retain project decisions, detect stale results, stop on input limits | Broader language resolution, large-repository summaries and managed workspace performance measurements |
| Existing projects | Read-only overview, arrival and test snapshots, revision-bound capture and write review, caller hints, case comparisons and local review summary | Five observed user sessions, larger repository measurements and live provider validation |
| Engineering workflows | Optional bug reproduction with scoped test preparation, feature task mappings, refactor case protection and explicit approval | Hosted matrix, Linux managed reproduction and observed user journeys |
| Quality | Clean preview and whitespace repair, Rescue baseline, narrow credential audit, reviewed test manifests, streamed Node and portable test summaries, optional case identity gate, evidence gate and static blockers | Reliable test counts across runners, independently verified criterion coverage, semantic refactoring, dependency and licence tooling, general security assessment |
| Full stack | Ledger frontend, API, local component snapshots and previous snapshot selection, local health observations | Durable production services, authenticated cloud deployments, migration and rollback automation |
| Team | Feature branch guidance, local Git claims and worktrees, plan export, workspace revision and contract labels | Authenticated distributed scheduling, remote synchronization, merge and API compatibility gates |
| Ecosystem | Driver and worker protocols, revision-bound external findings, local reports, browser smoke job and scripted timings | Full plugin SDK, virtual users, background monitoring, comparative benchmarks |
| Platform confidence | Node 22 minimum; additive Windows/macOS/Linux CI matrix on Node 22/24/26; packed offline install and Manual demo; Unicode/space path, Windows batch launcher and process-tree timeout regression cases; Linux Bubblewrap remains separate | Hosted platform matrix green results; migrate live required checks before removing compatibility jobs; five observed first-use sessions. See [the accepted plan](PRODUCT_IMPROVEMENT_PLAN.md). |

## Recommended release order

The [platform confidence and first-use plan](PRODUCT_IMPROVEMENT_PLAN.md) is in implementation. Do not claim validated Windows/macOS/Linux parity until the new hosted matrix passes. Host and Manual support remain distinct from Linux-only managed execution.

1. Run the [release checklist](.github/RELEASING.md) and keep the developer preview label. Verify package name ownership before any publication.
2. Run live, consented smoke tasks with a small project for each named adapter. Log CLI version, OS, authentication path, role handoff, before and after hashes, workflow failures, cancellation and credential handling. Publish compatibility only after a pass.
3. Validate starter onboarding with five new users. Measure time to first useful action, where they pause and whether the plan matches the intended result.
4. Add safe dependency support and bounded context retrieval for large projects. Validate additional runner formats and extend independent test policies.
5. Exercise a controlled staging service, protected remote claims and a two-repository contract change in disposable environments. Gate all remote operations on owner consent.
6. Extend using documented, reviewed modules. Measure improvements against equal tasks and budgets before making competitive claims.
