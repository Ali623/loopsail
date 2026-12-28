# Security and privacy

Use trusted working copies and keep a backup. This is a developer preview. Do not rely on it as the sole security control for a release. Report sensitive problems privately using the repository's private vulnerability reporting channel if enabled. If no channel exists, ask for a private contact without posting sensitive details.

## Boundaries

- Inspect the repository, chosen executable paths, commands, scripts and operational configuration before use. Local workflow records are mutable. A copied workflow could contain dangerous commands. CLI checks, explicit rescue baseline checks, cleanup checks and trusted script drivers can run code with your account's permissions. Do not run these on untrusted projects.
- Managed role processes use a restricted Linux filesystem with Bubblewrap. System directories including /opt and /usr are readable. The provider cannot directly write the host project through normal file access. Checks get a disposable writable copy. Network access is **not blocked**. This mode does not defend against malicious services or replace a separate sandbox for untrusted code.
- A managed worker sees the included text and recent workflow context. Selected authentication variables go to the corresponding provider. CLI configuration or session files in your home directory are not mounted. Secret detection is heuristic and cannot guarantee privacy. Inspect input and remove actual secrets and confidential information before invoking any provider.
- The scanner omits dotfiles, private-looking filenames, binary data, common caches and generated output. Exclusions can hide relevant source. Review coverage before use. An inventory is evidence of file reading, not model comprehension.
- Keep `.loopsail/`, `.loopsail-kit/` and legacy state private. They may contain raw source backups, checks, file paths, failure output and private notes. Ignore rules are not access controls. Review shared plans, dashboards and terminal output before posting.
- Only whole-file proposal operations have a transaction journal. The latest transaction can be rolled back if its output still matches. Avoid concurrent editors. A local process that can change the journal, replace directories during a write or modify workflow files can defeat these controls. No automatic migration rollback or remote recovery is provided.
- Never grant an assistant write scope over protected data, tests you need as independent evidence, or release credentials. Passing a command checks its exit status. It cannot confirm test completeness. Use branch protection, dependency review, independently maintained tests and human review before deployment.
- Staging creates local snapshots. Deployments to public hosts, registry publishing and external communications require separate operator action. The teaching applications are local demos only.

Managed restrictions carry into new features. Only the operator should confirm `loopsail execution host` at the start of a feature. This clears inherited commands. Review scripts and authorize new commands before executing them on the host. A workflow revision detects changes to recorded history. It cannot authenticate a person or protect against modifications by a local writer.

## Existing projects

Inspection uses local Git metadata with optional index writes, filesystem monitoring, configured clean filters and submodule inspection disabled. Continue to use trusted working copies. Unknown Git status is distinct from a clean working tree. Direct editors, installation changes and trusted check scripts are outside whole-file proposal protection.

An existing-project workflow can retain private Git paths and branch names, file hashes, focus hints, manual observations and test case IDs. The full JSON report and baseline review are private. Use `loopsail report --summary` to preview a smaller set of counts. Review public goal text and output before sharing. Baseline previews authorize only the displayed commands and environment at the recorded revision. Recheck executable paths and project scripts yourself.

## Focused context

The optional `.loopsail-kit/context-index.json` contains file names, metadata, hashes and local import hints. Keep it private. Metadata reuse can miss changes on some filesystems. Use `--refresh` when in doubt. Full verification and proposal revisions ignore this index.

The `--source --json` options print selected source code to stdout. Relative imports can select files outside the requested directory within the same project. Review the file list and remove sensitive data before sharing. For managed runs, `--focus` selects source roots and resolved imports. Workflow notes, goals and check output can also contain information from outside that selection. Inspect them before sharing. Only `run --scope` authorizes proposal paths. Checks use every eligible file in a temporary workspace outside the project.

## Evidence and external tools

Whole-file proposals reject paths under the top-level `independent-tests/` directory. This protection applies to proposals even when the selected scope includes that directory. Editors, trusted drivers and host check commands can still change files. The baseline detects changes to independent tests at check boundaries. A local operator can approve a new baseline. A test summary is a claim by the running program. LoopSail compares eligible test files against reviewed hashes. The default gate can miss changed behavior inside dependencies, excluded files or runtime test selection. The strict gate checks runner-reported case identities. Neither verifies what a passing assertion proves.

Review observations are supplied by people or assistants. The gate checks for links and saved results. It cannot determine whether a test proves a requirement. Keep independent checks in trusted CI and configure them to fail when no tests run.

The revision in an external findings report identifies the source snapshot. It does not authenticate the producer. Use trusted tools and check their exit codes. Findings apply to the current gate invocation only. Keep report files outside the source tree and redact sensitive messages before sharing CI output.

## Reporting template

Include the operating system, Node version, command, expected behavior, observed behavior and a minimal synthetic reproduction. Remove all keys, internal customer details and private output.
