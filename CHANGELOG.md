# Changes

## Unreleased

- Align the release archive workflow with the Pocket Ledger demo's passing review-evidence gate.

- Require Node.js 22 or newer and validate the CLI across Windows, macOS and Linux on Node 22, 24 and 26.
- Add offline packed-install and Manual demo coverage to the platform CI matrix.
- Harden Windows check execution by rejecting direct .cmd/.bat launchers without invoking a shell and terminating timed-out process trees.
- Preserve Unicode proposal paths while rejecting Windows device names and unsafe directory junctions.
- Correct Windows reserved-name matching for superscript digits and use an ASCII-safe site footer separator.

## v0.1.2

- Add opt-in bug-fix workflows that record expected and observed behavior, reproduce identified failing cases and require those cases to pass after repair.
- Add feature task mappings with criterion-level review evidence.
- Add refactor baselines that track passing cases through verification.
- Preserve workflow policy across sessions and keep manual observations distinct from automated results.
- Include the release checklist in the packed CLI and correct its protected-branch guidance.

## Developer preview

- Install a project-specific integration, switch the selected assistant and preserve local instructions.
- Plan through guided questions and review a static design direction.
- Run a controlled role worker on Linux, with complete-file validation and rollback.
- Inspect existing projects, check cleanup proposals and export local progress.
- Coordinate local Git worktrees and stage components independently.
- Reproduce three runnable projects with tests, review requests and repairs.

### Migration

Existing workflow directories are read in place. The managed runner uses `loopsail run`. The previous named-provider form of `auto` is refused. Fully trusted local script drivers still support `auto --driver`. Rerun verification after adding new project instruction files.
