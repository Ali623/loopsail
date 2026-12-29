# LoopSail product improvement plan

**Status:** Accepted for implementation. Platform confidence work is in progress. First-use participant research is deferred to a future milestone.
**Prepared:** 2026-12-29
**Next milestone:** Platform confidence and first-use validation

## Decision summary

LoopSail already has broad workflow coverage: onboarding, planning and approval, task loops, checks and review, saved context, evidence gates, existing-project inspection, offline/manual use, local team worktrees, and a Linux managed runner. The next investment should prove that people can use the existing workflow reliably and understand its evidence before adding another broad workflow stage.

Prioritize the supported runtime and core CLI across Windows, macOS, and Linux. Defer participant research and onboarding changes to a future milestone. Managed isolation remains Linux-only until separate Windows and macOS designs meet an explicit security threat model.

## What the repository contains

- **CLI and command routing:** `bin/loopsail.mjs`, `src/commands.mjs`; parsing, dispatch, help and command option metadata are spread across more than one place.
- **Onboarding and assistant handoff:** `src/onboard.mjs`, `src/terminal.mjs`, `src/project.mjs`, `src/assistant-commands.mjs`, `src/planning.mjs`.
- **Workflow engine:** `src/workflow.mjs`, `src/policy.mjs`, `src/actions.mjs`, `src/runner.mjs`, `src/process.mjs`, `src/verification.mjs`.
- **Context and evidence:** `src/context.mjs`, `src/focus.mjs`, `src/managed-source.mjs`, `src/test-results.mjs`, `src/evidence.mjs`, `src/manifests.mjs`.
- **Existing-project and team support:** `src/existing-wizard.mjs`, `src/inspection.mjs`, `src/baseline.mjs`, `src/comparison.mjs`, `src/branch.mjs`, `src/team.mjs`, `src/worktree.mjs`.
- **Safety boundaries:** `src/guard.mjs`, `src/protection.mjs`, `src/execution.mjs`, `src/managed.mjs`, `src/adapters.mjs`; local commands still run with the operator's permissions, while managed mode uses Linux Bubblewrap.
- **Regression coverage:** feature-oriented files in `tests/`, offline sample apps and reporters in `examples/`, and a GitHub Actions matrix in `.github/workflows/test.yml`.

This is a fairly feature-rich CLI with many separate modules and an expanding command surface. The product risk is now that setup, platform differences, or evidence limits make the existing workflow hard to use or trust. Avoid adding commands until observations show a missing capability.

## User needs and evidence

| User segment | Likely friction | Evidence status |
|---|---|---|
| New programmers and domain experts | Turning an idea into bounded requirements, choosing checks, understanding Git/test terms, and knowing what to do next | Product hypothesis. Broad developer surveys do not establish this segment's needs. Observe these people directly. |
| Intermediate developers using coding assistants | Losing requirements and decisions between tools/sessions; spending time repairing output that is nearly right; uncertainty about whether a fix is real | Broad survey signal: Stack Overflow's 2026 survey reports that 63.2% encounter incomplete work information, 79% find needed context after a task has started or finished, and 48% trust AI output when they can easily verify it. This is not LoopSail-specific research. |
| Experienced developers and maintainers | Keeping ownership, scoped changes, reproducible checks, privacy, and reviewable evidence while agents do more work | Broad survey signal: only 6.6% of respondents report trusting AI for important work decisions; project requirements and source/docs are the most requested context. Validate which problems LoopSail solves in practice. |

Sources: [Stack Overflow Developer Survey 2026](https://survey.stackoverflow.co/2026/) and [2025 DORA research](https://dora.dev/research/2025/dora-report/). DORA describes AI as an amplifier of the system around it; more generated code does not replace clear workflow, ownership, or feedback. These sources identify broad trends, not the needs of LoopSail's specific users.

## Current engineering findings

1. **The requested OS promise is not yet demonstrated.** Before this implementation, CI covered Ubuntu and Windows on Node 20, 22, and 24. The implementation adds a separate Windows, macOS and Linux matrix on Node 22, 24 and 26; hosted results are still pending. Browser smoke runs on Ubuntu, and managed isolation has a separate Linux/Bubblewrap job.
2. **The runtime floor is stale.** `package.json` and the README previously claimed Node 20+, and the original required CI matrix includes Node 20 for check-name compatibility. Node 20 is End-of-Life; Node 22, 24, and 26 are currently listed as LTS by the [Node.js release schedule](https://nodejs.org/en/about/previous-releases). The implementation sets the package minimum to Node 22 and adds a Node 22/24/26 platform matrix. The existing Node 20 jobs remain temporarily until the live branch ruleset is migrated.
3. **Windows command launching needs explicit coverage.** `src/process.mjs` special-cases npm but invokes other commands with `shell: false`. Windows package-manager shims and `.cmd` files can behave differently from Unix executables. Do not solve this by enabling a shell globally; preserve argument boundaries and test any supported launcher.
4. **Interactive and filesystem differences are material.** Raw terminal input, Ctrl-C, process-tree timeouts, path separators, Unicode and spaces in paths, line endings, symlinks/junctions, and executable discovery can differ by OS. Windows currently skips one symlink-parent safety test.
5. **Managed execution must remain fail-closed.** `src/managed.mjs` deliberately requires Linux and `/usr/bin/bwrap`. Host/manual support on three OSes does not imply isolated agent execution on three OSes. Do not fall back to host execution when a sandbox is unavailable.
6. **Evidence has a deliberate limit.** A passing command and a runner-reported case ID are useful evidence, but LoopSail cannot prove that a test meaningfully establishes a requirement. The CLI should make the distinction between passed checks, linked observations, stale evidence, and release-gate readiness easy to understand.
7. **There is a maintainability opportunity after the platform baseline.** Command and option metadata are represented in `src/commands.mjs` and separately in the CLI help/dispatch surface. A shared registry or completeness checks could reduce drift; this is lower priority than reliability and user validation.

## Improvement options, ranked

| Priority | Improvement | User value | Cost/risk | Decision |
|---|---|---|---|---|
| P0 | Core CLI and Manual/host workflow support contract for Windows, macOS, and Linux; supported Node LTS floor; packed-install and offline smoke matrix | A person can install and complete a basic workflow on their OS without discovering platform failures late | Medium; platform-specific process and filesystem behavior needs care | **Selected for the next milestone** |
| P1 | Observe first-project and existing-project journeys; reduce repeated setup and unclear next actions based on observations | Helps beginners/domain experts start, and lets experienced users adopt it without changing their engineering habits | Small research effort, then variable implementation effort; avoid assumptions | Include discovery and measurements in the selected milestone; ship UX changes only when evidence supports them |
| P1 | Explain evidence and gate status at the point of use: what ran, what is linked to a criterion, what is manual, what is stale, and what action is next | Makes verification understandable and prevents a green test command from being mistaken for a release-ready result | Medium; must preserve existing gate semantics | Follow-up after usability observation |
| P2 | Consolidate command/option metadata or add completeness checks | Prevents help and implementation from drifting as the CLI grows | Medium refactor risk across a large dispatcher | Defer until a user-facing need or drift is reproduced |
| P3 | Add Windows/macOS managed execution | Could make managed roles available beyond Linux | High security and maintenance risk; platform isolation primitives differ | Separate threat-model and architecture project; no host fallback |
| P3 | Remote coordination, more provider integrations, broader dependency/security scanning, larger context limits | Could help some teams and large projects | High scope; user demand and safe operating model are unproven | Defer; measure demand first |

## Selected milestone: platform confidence

### Goals

- Establish a truthful, testable support contract for the core CLI, packed installer, Manual workflow, and host checks on Windows, macOS, and Linux.
- Test supported, maintained Node LTS releases. Based on the current release schedule, target Node 22, 24, and 26. The package engine and user-facing docs now set Node 22 as the minimum; legacy Node 20 jobs remain only until live required checks are migrated.
- Make platform-specific behavior fail clearly and safely. Managed execution continues to require Linux and Bubblewrap.
- Keep onboarding changes and participant research out of this milestone.

### Work packages

#### 1. Set the support contract

- Define platform and runtime support per capability: core CLI, packed install, Manual workflow, host checks, interactive setup, browser smoke, and managed isolation.
- Update `package.json` `engines`, README badge/instructions, release checklist and status docs together. Do this only as part of the implementation after owner agreement on the Node floor.
- State that Windows/macOS host or Manual support does not mean managed isolation support.

#### 2. Add OS coverage and close proven test gaps

- Extend CI to Windows, macOS and Linux for Node 22/24/26; keep Linux/Bubblewrap isolation as a separate required job.
- On each OS, install from a newly packed archive, compare packaged/source CLI version and help, and complete a fresh offline/manual workflow plus supported language demos.
- Add focused cases for paths with spaces and non-ASCII characters, nested Windows-style paths, CRLF/LF, non-TTY use, interactive selection/Ctrl-C, missing executables, timeouts and child cleanup, dirty Git state, and filesystem link/reparse behavior.
- Exercise Windows command shims without weakening the no-shell/argument-boundary protections. Add only launch methods that can be tested safely.
- Confirm unsupported managed mode refuses to start any project command and does not silently switch to host execution.
- Keep provider-specific live compatibility claims separate; a CLI smoke test does not certify external assistants.

#### 3. First-use observation (deferred)

The five-participant qualitative study is deferred by the owner and is not part of this platform-confidence milestone or its release acceptance criteria. Revisit it in a separate product-research milestone when participant recruitment is practical.
### Acceptance criteria

- CI is green on Windows, macOS, and Linux for each supported Node LTS line, including packed install and fresh offline/manual smoke.
- The support matrix distinguishes validated core behavior from Linux-only managed execution and from unvalidated live provider behavior.
- Cross-platform tests cover process invocation, terminal fallback, paths/line endings, and safety-critical file behavior. Any unsupported combination has an actionable explanation and fails closed.
- No model output can enable a shell, choose a provider implicitly, skip a check, weaken independent tests, or cross approved write scopes as part of a platform fix.
- First-use research is deferred; this milestone makes no usability claims.
- The owner reviews the before/after platform evidence and updates the roadmap before expanding managed execution or adding broad feature work.

## Delivery sequence

1. **Platform support PR:** implementation is underway. Runtime policy, platform-specific process and filesystem cases, and packed install/offline smoke coverage are in the feature branch. Hosted results on Windows, macOS and Linux for Node 22/24/26 are pending.
2. **Reassess:** after the platform matrix is green, decide whether command metadata consolidation, large-project performance, portable managed execution, or user research merits a separate plan.

Keep changes reviewable and independently testable. Do not combine a new sandbox backend, remote team service, broad security scanner, or provider expansion with the platform parity work.

## Risks and dependencies

- Hosted OS images and supported Node lines change over time; review the matrix against official support schedules at each release.
- Fixing Windows command shims could widen command execution if done with a global shell. Require exact-argument tests and threat review.
- CI on three operating systems still cannot prove compatibility with every terminal, shell, distribution, filesystem, or AI provider.
- Managed execution depends on Bubblewrap and Linux namespace support. Containers may disable the required namespaces; preserve clear diagnostics.
- Small user sessions can surface friction but cannot estimate population-wide success. Follow repeated patterns with more observation before broad claims.

## Review outcome to record

Keep the current developer-preview status until the platform acceptance criteria are met. Participant research requires a separate future decision.
