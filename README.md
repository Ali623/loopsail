# LoopSail

**Give a coding assistant a task. Get an explanation of what passed, what failed and what still needs your decision.**

LoopSail is a local, open-source CLI that walks a project through planning, implementation, checks, review and repair. You can work manually, run a trusted script or try managed roles with one coding assistant. Keep the application and its tests when you remove LoopSail.

[Try the examples](#try-a-real-project) · [Commands](docs/WORKFLOW.md) · [Assistant setup](docs/PROVIDERS.md) · [Safety](SECURITY.md) · [Roadmap](IMPLEMENTATION_PLAN.md)

## Try a real project

You need Node.js 20+ and npm. Download the installer from the project's releases if available. From the download directory run

```sh
npm install -g ./loopsail.tgz
loopsail create ledger pocket
cd pocket
loopsail report
loopsail verify
node start.mjs
```

Open [Pocket Ledger](http://127.0.0.1:4173) and create a disposable account. Add an expense, sign out, then open a second account. The two users should see different records. Stop with Ctrl+C. This is a local teaching app with in-memory data.

**Expect a deliberate failure.** The offline recipe first accepts an invalid amount. A real HTTP test rejects it. A scripted repair fixes the validation, then a scripted review catches missing instructions. Open `.loopsail-kit/report.html` to see the sequence. No model or cloud account is used. These recipes reproduce known projects from included source. They demonstrate the runner without claiming AI-generated results.

From a source checkout, use `npm install -g .` in the folder containing package.json. Keep the checkout if npm links it. Alternatively, run `node bin/loopsail.mjs create ledger pocket`. For a one-off demo without global installation, try `npx --yes ./loopsail.tgz create ledger pocket`. Use a fresh target each time. The public registry name has not been reserved or published by this project.

| Command from a parent directory | Result | Try it |
|---|---|---|
| `loopsail create ledger pocket` | Expense tracker with separate HTTP API and frontend | `cd pocket` then `node start.mjs` |
| `loopsail create queue tickets` | Local task API with validation and completion | `cd tickets` then `node api.mjs` and open [tasks](http://127.0.0.1:4180/tasks) |
| `loopsail create hours timesheet` | Python timesheet summarizer | `cd timesheet` then `python3 hours.py sample.csv` |
| `loopsail demo tiny --lang c` | C slug helper with two repairs | Requires a Unix-style cc toolchain. Try js or python as well. |

## Start your own project

In a new directory or a trusted working copy, run

```sh
loopsail install
loopsail start
```

1. Choose one assistant or manual mode. Installation writes instructions for that choice and preserves existing files. It does not install or sign into a third-party assistant.
2. Describe your idea and choose who will work on it. Take the short route or customize repositories, stack, design, access, hosting and reviews. Press q to pause or b to go back at a choice.
3. Read the proposed tasks with `loopsail next`. Web and mobile projects get a static design sample. Use `loopsail preview dark` to compare. Approve with `loopsail approve`, or request another plan with `loopsail revise "Explain what should change"`.
4. Follow `loopsail next` to work by hand. For automated execution, use [the managed guide](docs/PROVIDERS.md). Installing instructions alone does not run a model or grant permissions.
5. Check the result with `loopsail dashboard`. View a compact, shareable plan with `loopsail share`. Inspect it before publishing.

The questionnaire creates a rule-based starting plan. Choosing an automation preference records intent. Running an external assistant always requires an explicit command.

### Example of a manual cycle

Start from an empty folder. This example asks you to create an actual file and then checks its contents.

```sh
loopsail start "Write a welcome message" --type cli --check "node -e 'if(!require(\"fs\").readFileSync(\"welcome.txt\",\"utf8\").includes(\"Hello\"))process.exit(1)'"
loopsail approve
echo Hello > welcome.txt
loopsail done "Created welcome.txt"
loopsail check
loopsail done "Read the greeting and verified the expected text"
loopsail check
loopsail verify
```

The example uses a POSIX shell. For a real project, supply its test script or build command. You can register multiple commands by repeating `--check`. Pick commands you trust.

## Where the loop stops

```mermaid
flowchart TD
  A["Approve the plan"] --> B["Implement one task"]
  B --> C{"Checks pass?"}
  C -->|No| D["Repair with feedback"]
  D --> C
  C -->|Yes| E{"Review accepted?"}
  E -->|No| D
  E -->|Yes| F{"More tasks?"}
  F -->|Yes| B
  F -->|No| G{"Final checks pass?"}
  G -->|No| D
  G -->|Yes| H["Ready for operator review"]
```

A missing answer, stale files, process timeout or exhausted repair budget pauses the loop. Each run has a step limit. A completed workflow describes the configured checks. It does not certify security or deploy anything to production.

## Useful commands in an existing project

| Command | What it does |
|---|---|
| `loopsail rescue` | Read-only inventory of potential problems, ordered by severity |
| `loopsail clean` | Preview duplicate files, unfinished work, suspicious assertions and whitespace |
| `loopsail audit` | Flag potential credential literals without printing their values |
| `loopsail context --json` | Check included file hashes, exclusions and the project revision |
| `loopsail team claim --id T1 --owner sam` | Reserve a local task across linked Git worktrees |
| `loopsail deploy frontend` | Preview a local copy of a verified component. Add `--yes` to stage it |
| `loopsail benchmark` | Run all three scripted examples with timings and repair counts. Requires Python 3 |
| `loopsail --help` | List commands and common flags |

## Compatibility and trust

The portable path works with ordinary project commands and manual handoffs. The managed runner currently needs Linux, functional Bubblewrap, a small self-contained project and a compatible assistant or a local worker. Live assistant compatibility is experimental. Keep secrets and private information out of project inputs. A trusted driver runs as your account. Read [SECURITY.md](SECURITY.md) before running automation.

See [the workflow reference](docs/WORKFLOW.md), [driver contract](docs/DRIVERS.md), [project walkthroughs](docs/EXAMPLES.md) and [contributor guide](CONTRIBUTING.md). Apache-2.0 licensed.
