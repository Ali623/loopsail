# Why I built LoopSail

Imagine opening a project on Monday morning. On Friday, your coding assistant said the expense tracker was ready. You remember testing a purchase. Did you also check whether another person could see it?

You could scroll back through the conversation. You could run the tests again. First, though, you'd need to remember which tests you ran and what you agreed the app should do.

I built LoopSail because I wanted to answer those questions from the project folder. LoopSail is an open-source command-line tool that keeps the plan, tasks and check results together. When I come back, I run `loopsail next` to see where I left off.

## Start with a decision that changes the design

"Build an expense tracker" sounds like a clear request. Now ask who should see each purchase.

Roommates splitting groceries need to see the same expenses. Someone keeping a personal spending diary expects their purchases to stay private. Both apps might have an identical form for adding a purchase. They need very different rules for sharing it.

For the personal version, I'd start with this request.

> I want to record my spending and see my total. When I sign out and someone else signs in, they should see only their own purchases.

That gives me a way to judge the first version. I can record a purchase in one account, switch accounts and check that the second account is empty. Then I can switch back and make sure my purchase is still there.

## Turn that decision into a task

With LoopSail installed, run `loopsail` in your project folder. Choose a coding assistant, review the files LoopSail proposes to add and open the assistant in that same folder. Follow the planning instructions shown in the terminal. If you prefer to work on your own, choose **Manual** and answer the questions there.

Once the plan is saved, run `loopsail next`. I'd look for a task that covers the two-account check. If the plan only says "add sign-in", I'd ask for a revision.

```sh
loopsail revise "Test that each account can see only its own purchases"
```

Return to planning, then review the updated tasks. When the plan matches what you want, tell your assistant "Approve this plan and continue." With permission to run commands and edit files, it can record your approval, implement each task and run the checks you authorize. In Manual mode, run `loopsail approve` yourself.

If you use Git, start a feature branch before implementing the task. Work in the project folder and follow `loopsail next` through the build, checks and review. If a check fails, LoopSail keeps the output with the task so you or your assistant can investigate and try again.

## Try a repair in Pocket Ledger

Pocket Ledger is a small expense tracker bundled with LoopSail. You can try it without an AI account. The demo uses a script for the edits and review, and runs real tests against the app.

With Node.js 20 or newer and npm installed, download **loopsail.tgz** from [GitHub Releases](https://github.com/Ali623/loopsail/releases). Open a terminal in your download folder and run

```sh
npm install -g ./loopsail.tgz
```

Move to a directory where you want to keep the demo. Use a fresh folder name for `pocket`.

```sh
loopsail create ledger pocket
cd pocket
loopsail report
```

**The first test failure is intentional.** Pocket Ledger requires every purchase to cost more than zero. The form already rejects a purchase of zero euros. But what happens if another program sends that amount straight to the server, skipping the form?

The test does exactly that. The first version saves the purchase. The script corrects the server's validation rule, then LoopSail runs the same test again. This time the server rejects the purchase.

Open `.loopsail-kit/report.html` to see both attempts. Look for a second repair after the tests pass. The reviewer finds that the README has a title but no instructions for starting the app. That's a problem a new user would notice immediately, even though every calculation works.

## Check the privacy rule yourself

Once the demo reaches **READY**, run these commands from the `pocket` folder.

```sh
loopsail verify
node start.mjs
```

Open the address printed by the server in your browser. Use disposable accounts and sample data.

1. Create an account and record a grocery purchase for 12 euros.
2. Sign out and create a second account. Its purchase list should be empty.
3. Sign back in to the first account. The grocery purchase should still be there.

Keep the server running while you switch accounts. Press Ctrl+C when you're finished. Restarting the demo clears its data.

## Pick up where you left off

Close the terminal, open a new one in the same project folder and run `loopsail next`. For the finished demo, you can revisit the report. In a project that's still underway, you'll see the next step for the current task.

That's what I wanted on Monday morning. I can see what we agreed to build, which checks ran and what still needs my attention.

[Try the other examples](index.html#examples) or [start your own project](index.html#project).
