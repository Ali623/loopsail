# Maintaining LoopSail

This is the source repository of a general software development workflow. Read README.md and IMPLEMENTATION_PLAN.md before changing behavior. Work on the user's requested scope and preserve unrelated edits.

- Use LoopSail for the product name and `loopsail` for the command. Keep release numbers out of the main README, project folder, download names and welcome screen.
- Keep starting a project simple. A person with no coding agent should be able to run the wizard, see the next action and complete a project.
- Keep the engine independent of programming languages, frameworks and AI providers. Put conventions in src/stack.mjs and adapters in src/process.mjs or separate modules.
- Never let model output authorize arbitrary commands or skip checks. Keep manual evidence distinct from automated results. A different agent should be able to resume without the original chat.
- Preserve finite loop budgets, feedback, refusal to overwrite instructions, local state compatibility and actionable failure messages.
- Use tests for behavior and edge cases. Run `npm test` plus a fresh offline demonstration. Report exactly what was tested and what remains unknown.
- The repository contains reusable tooling. Use disposable target directories for demonstrations. Never store real credentials or private projects in examples.

## Release checks

Read SECURITY.md, the status table and the relevant module before modifying code. Inventory the project first and read complete affected files. Avoid patch operations. Keep provider choice explicit and role assignment automatic. Confirm the installer and CLI still work from a packed tarball in a new directory. Do not store machine-specific paths, keys or generated user state in releases.
