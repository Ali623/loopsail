# Extension contracts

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

Read [the managed walkthrough](PROVIDERS.md). A managed JavaScript worker receives one JSON document on stdin and writes one JSON reply to stdout. Fields include role, instruction, format, project, scope, revision and source. Each source record contains a path, hash, byte size and full content. The input describes one step. The worker must not advance the workflow or invoke the coordinator. Network use and provider costs are your responsibility.

| Stage | Required JSON |
|---|---|
| brief | `{"summary":"Audience and objective","criteria":["Visible outcome"]}` |
| plan | `{"design":"Approach","tasks":[{"role":"developer","title":"Write greeting","acceptance":"Shows Hello"}]}` |
| build or fix | `{"summary":"Added greeting","files":[{"path":"src/greeting.js","base":null,"content":"export const greeting = 'Hello'"}]}` |
| QA, security or review | `{"verdict":"pass","summary":"Evidence"}` or `{"verdict":"changes","summary":"Missing behavior"}` |
| Any model step | `{"blocked":"One specific question for the operator"}` |

Read [the example worker](../examples/managed-worker.mjs). Each role starts fresh with the same provider. A proposed write requires an operator-provided scope. A required check is never selected by a worker. For stronger coverage keep independent tests outside editable scopes. A role can still reason incorrectly. The review decision is a signal, not proof.

## Trusted legacy scripts

`loopsail auto --driver "node ../tool.mjs"` runs a fully trusted local program directly in the working tree. This compatibility path predates the managed protocol and can change arbitrary files. Only use code you have reviewed. The input is the project packet itself, and build/fix responses contain a summary after the program writes files. Use `--review-driver` only for another trusted local program. Named assistant invocations use `loopsail run`. The old `auto --agent` syntax is refused.

For a reproducible legacy run in the source checkout

```sh
loopsail -C trial-js init "Build a slug helper" --check "node test.mjs"
loopsail -C trial-js auto --driver "node ../examples/offline-driver.mjs js"
loopsail -C trial-js verify
```

Choose a fresh directory. The offline driver writes predetermined files. Use `loopsail demo tiny` to invoke this example directly.
