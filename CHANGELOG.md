# Changes

## Developer preview

- Install a project-specific integration, switch the selected assistant and preserve local instructions.
- Plan through guided questions and review a static design direction.
- Run a controlled role worker on Linux, with complete-file validation and rollback.
- Inspect existing projects, check cleanup proposals and export local progress.
- Coordinate local Git worktrees and stage components independently.
- Reproduce three runnable projects with tests, review requests and repairs.

### Migration

Existing workflow directories are read in place. The managed runner uses `loopsail run`. The previous named-provider form of `auto` is refused. Fully trusted local script drivers still support `auto --driver`. Rerun verification after adding new project instruction files.
