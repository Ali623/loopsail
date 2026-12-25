# I made the first test fail on purpose. Here’s why I built LoopSail.

A person enters €0.00 in an expense tracker. The browser refuses it, but the API accepts it. The screen looks finished. The rule is still broken.

That’s the first thing you’ll see go wrong in Pocket Ledger, a small web app I bundled with LoopSail. I put the mistake there deliberately. I wanted anyone trying the tool to watch a failure travel from a real test, back to a repair step, and through a second round of checks.

You can try the whole sequence on a laptop without signing into an AI service.

## The question that started it

When a coding assistant says “done,” what should I check before I trust the result?

An experienced developer might read the diff, inspect the test cases and run a few requests against the API. Someone building their first app may have no idea where to start. Even on a team, the evidence often lives in one person's chat window.

I built LoopSail as a small, open-source command-line tool that keeps those decisions and test results with the project. It has a simple rule. A failed check sends the task back for repair with the actual output attached. A reviewer can send it back too.

## Try it in a fresh folder

With Node.js 20 or newer, download the LoopSail installer from [GitHub Releases](https://github.com/Ali623/loopsail/releases). From the directory containing the archive, run

```sh
npm install -g ./loopsail.tgz
loopsail create ledger pocket
cd pocket
loopsail report
```

If you are working from a source checkout, run `npm install -g .` inside the repository first. Then run the last three commands above from a directory where you want your demo project.

Here’s what to look for in the report.

| Event | Why it matters |
|---|---|
| A check fails | The test sends zero cents directly to the running API. The first draft accepts it. |
| The implementation changes | The corrected rule rejects zero and negative amounts. |
| The API tests pass | The same tests check account separation, input validation and sign-out. |
| Review requests a change | The README has a title, but a new user still cannot run the project from those instructions. |
| The final checks pass | The report ties the result to the project files that were checked. |

Now try the app.

```sh
loopsail verify
node start.mjs
```

Open the address printed by the server in your browser. Create a disposable account, record an expense, sign out and use a second account. You should see an empty list. Restarting the server clears the demo data.

The example uses bundled source files and a scripted reviewer. The tests make real HTTP requests. I chose a repeatable demonstration so anyone can examine exactly what failed and how the runner responded. It tells us nothing about which AI model writes the best software.

## What happens when the code changes?

Stop the demo and change a visible label in `frontend/index.html`. Run `loopsail verify` again.

LoopSail should pause because the current files no longer match the earlier result. It's a useful interruption. A test from yesterday cannot tell you whether today's edited files still work.

To check the change, run `loopsail reopen`, then `loopsail check`. Review the label in the browser. If it looks right, record what you actually checked with `loopsail done "Reviewed the updated label"`, run `loopsail check` once more, and verify again.

That small experiment captures the reason I wanted a workflow that could outlive a chat session.

## How I use it on a new project

In an empty directory I run `loopsail install` and choose one assistant or manual mode. I plan in the assistant with the installed instructions or use the offline questionnaire in manual mode.

I can discuss architecture, data, design and hosting. I get a proposed plan before implementation. If I'm working with someone else, I can share a reduced copy of the plan while keeping raw logs local.

In the experimental Linux runner, one provider can take on developer, QA, security and review roles in separate sessions. A worker proposes complete files. The coordinator checks the expected file hash and the paths I authorized before writing. My test command runs against a separate copy.

There are real trade-offs. Complete files cost more context. The restricted environment excludes installed project dependencies and large source trees. The network remains accessible. The live provider integrations still need field testing. I use manual handoffs when those limits matter.

## What I would like to learn from other builders

Try the demo, then try the read-only `loopsail rescue` command on a small project you know well. See if its suggestions match the work you would do first.

The most useful feedback is a concrete example. Which step made you open the source to figure out what to do next? Which check would you add before trusting the application? A small reproduction without personal data is enough.

If you want a smaller starting point, run `loopsail create hours timesheet` with Python 3 installed. The same loop checks a CSV utility in a completely different language.
