# Three projects built through LoopSail

Use new directories for each command. A built-in recipe reads the bundled source, generates an intentionally incomplete first pass, submits whole-file changes, exercises the real runner and repairs a known mistake. A scripted reviewer compares the result with the reference source. These demonstrations are reproducible without an AI account. They do not measure model performance.

## 1. Pocket Ledger

```sh
loopsail create ledger pocket
cd pocket
loopsail verify
loopsail dashboard
loopsail deploy frontend --yes
loopsail deploy backend --yes
node start.mjs
```

Open the address printed by the server in your browser. The API runs on port 4174. Create two disposable accounts to see isolation. The first generated draft lets zero amounts through. The corrected API refuses them. The review step also requires instructions for separate servers.

After stopping the server, try a change in a fresh branch. Run `loopsail new "Allow filtering by category" --pause-plan`. Record the behavior with `loopsail done "Show only the selected category" --criterion "Clearing the filter restores all entries"`. Write the plan with `loopsail done "Filter the displayed list without changing stored purchases" --task "Add category filter, clear option and regression test"`. Approve it. Use `loopsail next` throughout. Extend the tests before treating the feature as done.

## 2. Queue

```sh
loopsail create queue tickets
cd tickets
loopsail rescue --check "node checks.mjs"
node api.mjs
```

In another terminal

```sh
curl -X POST http://127.0.0.1:4180/tasks -d '{"title":"Write the launch article"}'
curl -X POST http://127.0.0.1:4180/tasks/1/finish
curl http://127.0.0.1:4180/tasks
```

A blank task title causes the deliberate first regression. The completed app trims input. It has no authentication and stores tasks only in memory.

## 3. Hours

```sh
loopsail create hours timesheet
cd timesheet
python3 hours.py sample.csv
loopsail verify
```

Expect LoopSail to total 1h 15m and Museum guide to total 1h 20m. Negative minutes must be rejected. Try adding your own project row in a disposable copy. The recorded project fingerprint changes. Run `loopsail reopen`, then repeat checks and review before verifying. On Windows use python in place of python3.

## Benchmark and reproducibility

Run `loopsail benchmark` in a terminal. The command creates three temporary directories, runs all recipes and removes them after collecting elapsed time, check-stage counts and repairs. A typical run contains two repairs in each project. One fixes a deliberate regression and the other addresses incomplete documentation. Runtime depends on your machine. No third-party model is benchmarked.

For a comparative study, freeze the task, starting revision, model settings, resource budget and independent acceptance tests. Report all attempts including failures. Measure human interventions, accepted tasks, regressions, elapsed time and provider-reported cost when available. Keep these separate from scripted timings.
