---
title: Guardrails for an AI coding agent
description: Short rule files, hooks that check every edit and commit, decisions before code and a browser check made an AI coding agent reliable.
date: 2026-12-26T23:58:00+05:30
tags: [ai, testing, architecture]
cases: [ai-suggestion-diff-review, subagent-parallel-tasks, visual-regression-percy]
---

{% casey "tldr" %}Working with an AI coding agent got reliable for me once the setup around it got strict: short rule files it reads before touching an area, hooks that lint every edit and refuse commits under the wrong name, open questions settled before any code, visible changes checked in a real browser, and pull requests written for someone who wasn't there. Each guardrail is small. In my sample repo the lint hook takes about 120 ms and the git guard under 60 ms, and the browser check caught a toolbar that a passing unit test missed.{% endcasey %}

I've written a lot of frontend code this year with an AI coding agent in the loop. The model matters, but whether a session ended in a change I could merge depended more on the setup around it: what the agent reads, what runs automatically when it acts, and what it has to prove before it says it's done.

This post shows that setup on a small public sample repo, with Claude Code as the agent. The ideas carry over to other agents; the file names and the hook format are Claude Code's.

## Rules as short files

Claude Code reads `CLAUDE.md` at the start of every session. The sample's has four rules, and the first one points elsewhere:

```md
# Working in this repo

- Read the rule file for the area you touch before editing: `.claude/rules/errors.md`, `testing.md`, `pull-requests.md`.
- Before writing code for anything with an open question, list the decisions with a recommended answer and wait for a reply. Use `docs/plan-template.md`.
- A change you can see in the page is checked in a browser: run `npm run browser-check` and look at the screenshots at 320, 375 and 1440 px.
- Commit and push only when asked.
```

The detail lives in small rule files, one per area: how errors are shown, how tests are written, what a pull request says. A short file gets read and followed. A long one gets skimmed, by people and agents alike.

Each rule is something you could check afterwards: "no `console.log` in committed code", "exact numbers for checks, not 'tests pass'". "Write clean code" can't be checked, so nobody can tell whether it was followed.

## Hooks: checks the agent can't skip

A rule in a file is a request. A hook is a command Claude Code runs itself when the agent acts, so it runs every time, whether or not the agent remembered the rule. Hooks live in `.claude/settings.json`:

```json
{
  "hooks": {
    "PostToolUse": [
      { "matcher": "Write|Edit", "hooks": [{ "type": "command", "command": "node \"$CLAUDE_PROJECT_DIR\"/.claude/hooks/lint-edited-file.mjs", "timeout": 30 }] }
    ],
    "PreToolUse": [
      { "matcher": "Bash", "hooks": [{ "type": "command", "command": "node \"$CLAUDE_PROJECT_DIR\"/.claude/hooks/guard-git.mjs", "timeout": 10 }] }
    ]
  }
}
```

Each hook gets a JSON description of what the agent just did, or is about to do, on stdin: the tool name, plus the file path for an edit or the command for a shell call. Exit code 2 is the one that matters. After an edit, it sends the hook's error output back to the agent. Before a shell command, it blocks the command and gives the agent the reason.

**Lint every edit.** The first hook lints the file the agent just changed and nothing else, so problems come back while the agent still has that file open, instead of in CI after the pull request is up:

```js
import { relative } from 'node:path';
import { ESLint } from 'eslint';

const input = JSON.parse(await new Response(process.stdin).text());
const file = input.tool_input?.file_path ?? '';
if (!/\.(js|jsx|mjs)$/.test(file)) process.exit(0);

const eslint = new ESLint({ cwd: input.cwd });
const [result] = await eslint.lintFiles([file]);
const problems = result?.messages ?? [];
if (!problems.length) process.exit(0);
console.error(problems.map((m) => `${relative(input.cwd, file)}:${m.line}:${m.column} ${m.message} (${m.ruleId})`).join('\n'));
process.exit(2);
```

When I fed it the event for an edit that added a `console.log`, it exited 2 with `src/debug.js:2:3 Unexpected console statement`. An edit to a clean file and an edit to a Markdown file both passed straight through.

**Guard the git identity.** The second hook runs before every shell command and blocks two things: changing the stored git identity, and committing as anyone other than the address in `.claude/identity.json`. A commit as `bot@example.com` was blocked with "This commit would be authored by bot@example.com, not you@example.com." `git config user.email` was blocked outright. A commit with the right identity went through, and so did one with the identity set for that single command, `npm test` and `git log`.

I added this one after learning it the hard way. An agent runs commands in whatever shell state it finds, and one stray `git config` in a shared checkout changes the author of every later commit, in every working copy that shares that config, without any message saying so.

{% casey "gotcha" %}Keep hooks fast, or you'll end up turning them off. In the sample, the lint hook took about 120 ms and the git guard under 40 ms on most commands, about 55 ms on a commit. A hook runs on every edit or every command, so you pay its cost all day.{% endcasey %}

## Decide first

The most expensive mistakes I've seen an agent make were confident choices on questions that were mine to answer: which of two behaviours a screen should have, whether a change was in scope, which branch to build on. It makes a reasonable guess, builds on it for an hour, and I find out at review.

So the rule is: before code, list every open decision with a recommended answer and a one-line reason, then wait. The plan template has a table for exactly that, with the answer column empty until I fill it in. Anything with an obvious default isn't a question; the agent takes the default and says so in the plan.

Answering a handful of questions up front is quicker than unpicking a wrong assumption from a finished change.

## Prove it in a browser

Unit tests prove logic, and say nothing about whether a page looks right. The sample has a toolbar with a test that checks its labels, including "Export 1,284 selected orders". The test passes. On a phone, the toolbar runs off the screen:

![The orders toolbar at 375 px wide. Before: the second button is cut off at the right edge and the page scrolls sideways. After the browser check: the buttons wrap onto two lines and fit.](images/toolbar-375.png)

`npm run browser-check` loads the page at 320, 375 and 1440 px, saves a screenshot of each and fails when the page is wider than the window. Before the fix, the page was 498 px wide at both phone sizes. After adding `flex-wrap: wrap` to the toolbar, it fit at all three.

The rule in `CLAUDE.md` makes this part of "done" for any change you can see. Attach the screenshots to the pull request too, so the reviewer sees the change without running anything.

## Write for a stranger

An agent writes its pull request description after seeing every step, for people who saw none of them, and left alone it tends to summarise the effort. The rule file asks for something else: what changed and why, how it was checked, with exact numbers, and a "Not tested" section even when it's one line.

"Not tested" turned out to be the most useful heading. It's where an agent admits it couldn't run the end-to-end suite, or only checked one browser, and I'd much rather read that in the description than find it in production.

## What went wrong

These are lessons from my own sessions.

- **Running agents in parallel cost more than it saved.** Several agents on one problem burned through usage limits fast and left me merging overlapping changes. Now one agent works at a time, and I split work only when the pieces don't touch each other.
- **Agents add things nobody asked for.** A helpful extra option or refactor makes the change bigger to review and harder to revert. The rule now is to do what was asked and suggest the rest in one line.
- **Slow hooks got skipped.** My early hooks ran whole test suites on every edit. I turned them off and lost the benefit. The ones that stuck check only what changed.
- **Long-lived branches drifted.** A branch the agent kept building on for days fell far behind main, and the rebase was worse than the feature. Small changes, merged often, suit an agent even more than a person.
- **"Done" meant "the tests pass".** Until the browser check was part of done, I kept finding layout problems after merge.

{% casey "staff" %}Every guardrail here is a check a careful team already wants, moved to where it runs every time. An agent makes more changes in an hour than a person does, so a missing check costs you sooner.{% endcasey %}

## The results

| Guardrail | In the sample |
|---|---|
| `CLAUDE.md` | 4 rules, pointing to 3 short rule files |
| Lint hook on every edit | Caught the `console.log` (exit 2); clean and Markdown edits passed; about 120 ms |
| Git identity guard | Blocked the wrong author and `git config user.email`; let 4 other commands through; 56 ms or less |
| Browser check | Page 498 px wide at 320 and 375 px while the unit test passed; fits after the fix |
| Plan template | Decisions with a recommended answer, settled before code |

## How to test it

Download the [whole sample](/writing/agent-guardrails/sample.zip), then run `npm install`, `npx playwright install chromium` and `npm run check`. It takes about 4 seconds: it feeds both hooks the same JSON Claude Code sends and prints what each one did, then runs the unit test and the browser check before and after the fix. Open the folder in Claude Code to use the rule files and hooks in a real session.
