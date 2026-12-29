# Contributing

Use Node.js 22 or newer. The CLI has no third-party runtime dependencies. Run `npm test`. Use a fresh project for any demo and keep personal information out of test fixtures.

## Project layout

- `bin/loopsail.mjs` is the CLI entry point and argument adapter.
- `src/commands.mjs` routes commands to focused modules. `src/workflow.mjs` owns workflow state transitions; `src/policy.mjs` owns workflow invariants.
- `src/process.mjs` runs trusted host commands. `src/managed.mjs` and `src/managed-source.mjs` implement the separate Linux/Bubblewrap path.
- `tests/` contains behavior-focused Node test files. `examples/` contains offline runnable projects.

Keep provider and language-specific conventions at the edges. Preserve the engine's provider- and stack-independent workflow model.

For a new language, add optional suggestions and a fixture. The engine should continue accepting an arbitrary new stack without a code change. For a new provider, test its adapter with a fixture and document the version and permission configuration if exercised live.

A change to the loop should include the failure, fix and resume paths. A change to setup should demonstrate a first run in an empty folder and in a repository with existing files. Document exit codes and compatibility implications. Preserve Apache-2.0 licensing and explain the provenance of any new dependency.
