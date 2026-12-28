---
title: "Finding the change that broke it"
description: "Halve the history to find the commit, halve the input to find the cause, and let a script do both so a tired person does not have to."
order: 17
checked: 2026-12-28
sources:
  - name: "Git, git-bisect"
    url: https://git-scm.com/docs/git-bisect
  - name: "Chromium, bisect-builds.py"
    url: https://www.chromium.org/developers/bisect-builds-py/
  - name: "Zeller and Hildebrandt, Simplifying and Isolating Failure-Inducing Input"
    url: https://www.st.cs.uni-saarland.de/papers/tse2002/tse2002.pdf
cases: [source-maps-production]
book: [54-testing-architecture]
related: [frontend/production-debugging, frontend/debugging-round]
---

## In brief

It worked last week and it does not now. Reading the code again is slow. Halving is fast: halve the history to find the change, and halve the input to find the part that matters.

## How it works

### Halve the history

`git bisect` takes one bad commit and one good commit, checks out a commit between them and asks which it is. A hundred commits take about seven checks, and a thousand take about ten.

### Let a script answer

`git bisect run <command>` asks your script. The exit code is the answer:

- `0`: good.
- `1` to `127`, except `125`: bad.
- `125`: this commit cannot be tested. Skip it.
- Anything else stops the bisect.

A missing command exits `127`, which is in the bad range. Some Git versions stop when the good commit also gives `127`. That cannot catch every broken script, so run yours on the good commit first.

### Halve the input

A failing page, payload or test often carries far more than the bug needs. Remove half. If it still fails, keep the cut. If not, put it back and remove a smaller piece. Zeller and Hildebrandt call this delta debugging. Their aim is a case where removing any single part makes the failure go away.

### When the browser changed

If your code did not change, the browser may have. Chromium publishes `bisect-builds.py`, which downloads builds between two versions so that you can find the one where behaviour changed.

## Where it breaks in production

- The bug comes from a dependency. Old commits install different versions unless a lockfile is committed and used.
- The check is flaky. One wrong answer sends bisect to the wrong half and it never says so. Run the check several times and call the commit bad on any failure.
- The script builds nothing and tests the last build. Every commit looks the same.
- Skipped commits sit next to the culprit, so git can only name a range.
- The change was a flag or a config value, not a commit.

## Trade-offs

- A script costs ten minutes to write and can run while you do something else. For three commits, do it by hand.
- Small commits make bisect precise. Squashed merges give one large answer.
- A reduced case takes effort and is what gets a bug fixed by someone else.

## Interview questions

### What does git bisect do? (junior)

<details>
<summary>Answer</summary>

**Strong answer.** It searches the history between a good and a bad commit by testing the middle each time, until one commit is left.

**Follow-ups**

- How many checks for a thousand commits?
- What if a commit does not build?

**Red flags**

- Checking commits one by one from the newest.

</details>

### Your check is flaky and bisect blames a typo fix. What happened? (mid)

<details>
<summary>Answer</summary>

**Strong answer.** One wrong answer moved the search to the wrong half. I would make the check reliable, or run it many times and fail on any failure, then check the named commit and its parent by hand.

**Follow-ups**

- How many runs are enough for a 1 in 20 failure?
- How would you record and replay a bisect?

**Red flags**

- Trusting the named commit without reverting it to see the bug go.

</details>

### A customer sends a 4 MB file that crashes the importer. What do you do? (senior)

<details>
<summary>Answer</summary>

**Strong answer.** Write a check that says whether the importer still crashes, then shrink the file with it until removing any one row stops the crash. Keep the small file as a test. Take care that customer data does not go into the repository.

**Follow-ups**

- What if two rows are needed together?
- How do you keep the sample private?

**Red flags**

- Stepping through the debugger on all 4 MB.
- Committing the customer file.

</details>

## Practise

**Exercise.** A repository with 100 commits and one planted bug, found by a script. Save these two files and the runner below in an empty folder, then run `sh run.sh`.

`make-repo.sh`

```sh
#!/bin/sh
# A repository with 100 commits. Commit 63 breaks total(). Commit 40 to 44 do not load at all.
set -e
rm -rf history && git init -q history && cd history
for i in $(seq 1 100); do
  if [ "$i" -lt 63 ]; then body='items.reduce((sum, n) => sum + n, 0)'; else body='items.reduce((sum, n) => sum + n)'; fi
  printf 'export const total = (items) => %s;\n// change %s\n' "$body" "$i" > total.mjs
  if [ "$i" -ge 40 ] && [ "$i" -le 44 ]; then echo 'export const = ;' >> total.mjs; fi
  git add total.mjs
  git -c user.name=demo -c user.email=demo@example.test commit -qm "change $i"
done
```

`check.mjs`

```js
// Exit 0: good. Exit 1: bad. Exit 125: cannot tell, skip this commit.
let total;
try {
  ({ total } = await import(process.cwd() + '/total.mjs'));
} catch {
  process.exit(125);
}
let ok = false;
try { ok = total([]) === 0 && total([2, 3]) === 5; } catch { ok = false; }
process.exit(ok ? 0 : 1);
```

`run.sh`

```sh
#!/bin/sh
set -e
sh make-repo.sh
cd history
git bisect start HEAD HEAD~99 >/dev/null
git bisect run node ../check.mjs > ../bisect.log 2>&1
git show -s --format='first bad: %s' refs/bisect/bad
echo "commits tested: $(grep -c "^running" ../bisect.log)"
git bisect reset >/dev/null 2>&1
```

Then shrink an input. Save as `reduce.mjs` and run `node reduce.mjs`.

```js
// Shrinks a failing input: drop big pieces first, then smaller ones, keep a cut only if it still fails.
export function reduce(items, fails) {
  let runs = 0;
  let size = Math.ceil(items.length / 2);
  while (size >= 1) {
    let cut = false;
    for (let start = 0; start < items.length; ) {
      const rest = [...items.slice(0, start), ...items.slice(start + size)];
      runs++;
      if (rest.length < items.length && fails(rest)) { items = rest; cut = true; }
      else start += size;
    }
    if (!cut) size = size === 1 ? 0 : Math.ceil(size / 2);
  }
  return { items, runs };
}

// The bug only shows when row 17 and row 80 are both present.
const rows = Array.from({ length: 100 }, (_, i) => i);
const result = reduce(rows, (r) => r.includes(17) && r.includes(80));
console.log('left:', result.items.join(', '), '| checks run:', result.runs);
```

**Expected result.** `run.sh` prints `first bad: change 63` and `commits tested: 7`. `reduce.mjs` prints `left: 17, 80 | checks run: 38`. Now make the check give a wrong answer one time in ten and run it several times. Some runs name a different commit.
