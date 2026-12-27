# Extension contracts

## Assistant planning

The selected assistant runs `loopsail planning` in the project directory. This read-only request returns the current stage, saved context, field limits, allowed story roles and an example with the current history revision. If the example is null, follow `loopsail next` and stop submitting plans.

Send the completed JSON object as literal stdin to `loopsail planning -` or save it in a private file outside the project and run `loopsail planning ../brief.json`. Read a fresh request after every submission. The initial request in a folder with no workflow uses revision zero.

```json
{
  "revision": 0,
  "goal": "Track purchases",
  "summary": "A single household records shared purchases on one device. Bank links are out of scope.",
  "criteria": ["Saved expenses survive restart", "A zero expense leaves the total unchanged"]
}
```

For the plan, copy the revision number from the latest request. This example assumes two history entries.

```json
{
  "revision": 2,
  "stack": "Node.js and SQLite",
  "architecture": "Store integer cents in SQLite. Validate amounts at the API boundary. Exercise persistence and invalid input with API tests.",
  "ux": "Show an empty ledger, focus the amount field and keep the typed value visible after a validation error.",
  "stories": [
    {"epic":"Capture","title":"Record a purchase","role":"backend","acceptance":"A positive purchase survives restart. Zero returns 400 and creates no row."},
    {"epic":"Ledger","title":"Display the household total","role":"frontend","acceptance":"Two saved purchases appear once each and the total matches their sum."}
  ]
}
```

LoopSail assigns sequential task IDs and dependencies in story order. Revisions may include updated `requirements` with `summary` and `criteria`. A stale revision or malformed submission leaves saved work unchanged. The planning endpoint cannot configure executable checks, write source files or approve work. The operator must review the plan. After explicit approval in chat, a command-capable assistant runs `loopsail approve --revision N` using the history revision from the reviewed `loopsail next --json` packet. Revision requests use `loopsail revise --revision N "feedback"`. Manual approval with `loopsail approve` remains available. This interface validates structure and workflow state, not the quality of a model's reasoning.

## External file handoff

For manual work, inspect `loopsail next --json`, `loopsail context --json` and `loopsail prompt`. A planning response can be submitted through `loopsail submit /path/to/response.json` in a manual cycle. Keep input documents outside your project so that saving them does not invalidate the project revision.

For edits, give the assistant the approved source and request complete text files. Use the actual project revision and current file hash from the context report. For a file that does not exist use null for base. Example shape

```json
{
  "revision": "copy the project revision here",
  "files": [
    {"path":"src/greeting.js","base":null,"content":"export const greeting = 'Hello'\n"}
  ]
}
```

Preview with `loopsail apply ../reply.json --scope src/greeting.js`. Review the actual JSON contents before adding `--yes`. The preview lists paths. A folder scope permits descendants. At the build or repair stage record the work with `loopsail done "Created the greeting"` and run `loopsail check`. Stale proposals, patch bodies, unsupported paths and linked files are rejected. Only the latest complete-file transaction is kept for rollback. Never allow two tools to edit the same checkout simultaneously.

## Managed worker protocol

Read [the managed walkthrough](PROVIDERS.md). A managed JavaScript worker receives one JSON document on stdin and writes one JSON reply to stdout. Fields include role, instruction, format, project, scope, revision and source. Each source record contains a path, hash, byte size and full content. The `coverage` object reports the source roots, selected and eligible counts, exclusions, source bytes and unresolved imports. If `coverage.partial` is true, the supplied files are a subset. Return a blocked question for missing inputs. Check results include `workspace` counts and the source revision used for the verification copy. The input describes one step. The worker must not advance the workflow or invoke the coordinator. Network use and provider costs are your responsibility.

| Stage | Required JSON |
|---|---|
| brief | `{"summary":"Audience and objective","criteria":["Visible outcome"]}` |
| plan | `{"design":"Approach","tasks":[{"role":"developer","title":"Write greeting","acceptance":"Shows Hello"}]}` |
| build or fix | `{"summary":"Added greeting","files":[{"path":"src/greeting.js","base":null,"content":"export const greeting = 'Hello'"}]}` |
| QA, security or review | `{"verdict":"pass","summary":"Evidence"}` or `{"verdict":"changes","summary":"Missing behavior"}` |
| Any model step | `{"blocked":"One specific question for the operator"}` |

Read [the example worker](../examples/managed-worker.mjs). Each role starts fresh. The final reviewer can use an explicitly selected second provider. A proposed write requires an operator-provided scope. A required check is never selected by a worker. For stronger coverage keep independent tests outside editable scopes. A role can still reason incorrectly. The review decision is a signal, not proof.

### Link the final review to requirements

For a passing review, include the brief criteria the reviewer actually checked. Use one-based integers in original brief order, each at most once per response. Each detail must be nonblank, contain no null characters and fit within 2,000 characters before trimming.

```json
{"verdict":"pass","summary":"Checked the greeting","evidence":[{"criterion":1,"detail":"The greeting test displayed Hello on startup"}]}
```

In managed mode only the final reviewer saves these links. QA and security passes record their summaries separately. Set `check` to the one-based command index when multiple passing test commands apply. Existing drivers can omit the array, but the [evidence gate](WORKFLOW.md#evidence-and-ci) requires at least one observation for each brief criterion across accepted tasks.

## Trusted legacy scripts

`loopsail auto --driver "node ../tool.mjs"` runs a fully trusted local program directly in the working tree. This compatibility path predates the managed protocol and can change arbitrary files. Only use code you have reviewed. The input is the project packet itself, and build/fix responses contain a summary after the program writes files. Use `--review-driver` only for another trusted local program. Named assistant invocations use `loopsail run`. The old `auto --agent` syntax is refused.

For a reproducible legacy run in the source checkout

```sh
loopsail -C trial-js init "Build a slug helper" --check "node test.mjs"
loopsail -C trial-js auto --driver "node ../examples/offline-driver.mjs js"
loopsail -C trial-js verify
```

Choose a fresh directory. The offline driver writes predetermined files. Use `loopsail demo tiny` to invoke this example directly.
