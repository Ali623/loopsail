# Changes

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
