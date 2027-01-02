import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { parseDemoTables, num, challengeBlocks, splitDiff, checkRecord, comparisons, byNumber, diagramAlt } from '../../scripts/content/sync-fdm.mjs';

const require = createRequire(import.meta.url);
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '../..');
const { chaptersForCase } = require(path.join(ROOT, 'lib/fdm-links.js'));

describe('num', () => {
  it('reads units, separators and "N of M"', () => {
    assert.equal(num('300 ms'), 300);
    assert.equal(num('1,284'), 1284);
    assert.equal(num('~11.4'), 11.4);
    assert.equal(num('41 of 376'), 41);
    assert.equal(num('-2.5%'), -2.5);
  });
  it('rejects text', () => {
    assert.equal(num('debounce'), null);
    assert.equal(num(''), null);
    assert.equal(num('300 ms then 1'), null);
  });
});

describe('parseDemoTables', () => {
  const out = `[1/2] Same keystream through three handlers
handler          calls
---------------  -----
raw (every key)  200
debounce 300 ms  1
throttle 100 ms  21

[2/2] Words
mode   note
-----  ----------
a      fast
b      slow`;
  const [t1, t2] = parseDemoTables(out);

  it('takes the title from the [n/m] line and splits columns by the dashes', () => {
    assert.equal(t1.title, 'Same keystream through three handlers');
    assert.deepEqual(t1.head, ['handler', 'calls']);
    assert.deepEqual(t1.rows[2], ['throttle 100 ms', '21']);
  });
  it('scales numeric columns to the largest value', () => {
    assert.deepEqual(t1.series[0].bars.map((b) => b.pct), [100, 0.5, 10.5]);
  });
  it('keeps text columns as a table with no chart', () => {
    assert.equal(t2.series.length, 0);
    assert.deepEqual(t2.rows, [['a', 'fast'], ['b', 'slow']]);
  });
});

describe('chaptersForCase', () => {
  const chapters = [{ num: '01', slug: '01-debounce' }, { num: '24', slug: '24-csp' }, { num: '40', slug: '40-z' }];
  const concepts = [
    { concept: 'Debounce', chapter: '01', terms: ['debounce', 'trailing edge'] },
    { concept: 'Content Security Policy', chapter: '24', terms: ['csp', 'nonce'] },
    { concept: 'Stacking context', chapter: '40', terms: ['z-index', 'index'] },
  ];
  const link = (c) => chaptersForCase(c, concepts, chapters).map((ch) => ch.num);

  it('matches concept names and acronyms', () => {
    assert.deepEqual(link({ slug: 'debounce-search', title: 'Debounce the search box', principle: '' }), ['01']);
    assert.deepEqual(link({ slug: 'csp-inline-script', title: 'Inline script blocked', principle: 'Use a nonce' }), ['24']);
  });
  it('matches multi-word chapter titles but not a word split off a title', () => {
    const titled = [{ num: '02', slug: '02-event-loop', title: 'Event Loop' }, { num: '30', slug: '30-keys', title: 'React Keys, Lists & Effects' }];
    const got = (c) => chaptersForCase(c, [], titled).map((ch) => ch.num);
    assert.deepEqual(got({ slug: 'event-loop-one-thread', title: 'The Event Loop Is One Thread', principle: '' }), ['02']);
    assert.deepEqual(got({ slug: 'side-effects', title: 'sideEffects: false and Tree Shaking', principle: 'Side effects' }), []);
  });
  it('does not link tree shaking to XS-Leaks through the term "side effects"', () => {
    const real = require(path.join(ROOT, 'src/_data/manifest.json')).cases.find((c) => c.slug === 'tree-shaking-side-effects');
    const nums = chaptersForCase(real, require(path.join(ROOT, 'src/_data/fdm/concepts.json')), require(path.join(ROOT, 'src/_data/fdm/chapters.json'))).map((ch) => ch.num);
    assert.ok(!nums.includes('128'), nums.join(', '));
  });
  it('puts an explicit fdmChapter first', () => {
    assert.deepEqual(link({ slug: 'x', title: 'Debounce', principle: '', fdmChapter: '40' }), ['40', '01']);
  });
  it('every hand-set fdmChapter names a chapter in the book', () => {
    const nums = new Set(require(path.join(ROOT, 'src/_data/fdm/chapters.json')).map((ch) => ch.num));
    const bad = require(path.join(ROOT, 'src/_data/manifest.json')).cases.filter((c) => c.fdmChapter && !nums.has(c.fdmChapter)).map((c) => c.slug);
    assert.deepEqual(bad, []);
  });
  it('ignores generic single words', () => {
    assert.deepEqual(link({ slug: 'search-index', title: 'Rebuild the index', principle: '' }), []);
  });
});

describe('challengeBlocks', () => {
  it('splits a challenge file into its describe blocks and test names', () => {
    const ts = `import { it } from "vitest";\n\ndescribe("Challenge 1", () => {\n  it("fires once", () => {});\n  it('keeps the last value', () => {});\n});\n\ndescribe("Challenge 2", () => {\n  it(\`counts \${"x"}\`, () => {});\n});\n`;
    const [a, b] = challengeBlocks(ts);
    assert.deepEqual(a.tests, ['fires once', 'keeps the last value']);
    assert.match(a.code, /^describe\("Challenge 1"[\s\S]*\}\);$/);
    assert.deepEqual(b.tests, ['counts ${"x"}']);
  });
});

describe('splitDiff', () => {
  it('splits per file and counts added and removed lines', () => {
    const text = 'diff --git a/x/a.ts b/x/a.ts\nindex 1..2 100644\n--- a/x/a.ts\n+++ b/x/a.ts\n@@ -1,2 +1,3 @@\n keep\n-old\n+new\n+more\ndiff --git a/x/b.ts b/x/b.ts\n--- a/x/b.ts\n+++ b/x/b.ts\n@@ -1 +1 @@\n-a\n+b\n';
    const [a, b] = splitDiff(text);
    assert.deepEqual([a.file, a.added, a.removed], ['x/a.ts', 2, 1]);
    assert.ok(a.diff.startsWith('@@ -1,2 +1,3 @@') && !a.diff.includes('+++'));
    assert.deepEqual([b.file, b.added, b.removed], ['x/b.ts', 1, 1]);
  });
});

describe('checkRecord', () => {
  it('reads each chapter\'s counts and claims, with escaped pipes and elided links', () => {
    const md = `# Fact check of Part 1\n\nintro\n\n## 01 · Debounce\n\n2 claims checked: 1 correct, 1 fixed, 0 tightened, 0 softened, 0 match the demo.\n\n| # | Claim | Where | Source | Verdict | Change |\n|---|---|---|---|---|---|\n| 1 | A \`a \\| b\` union | Trade-offs | [MDN](https://developer.mozilla.org/) | correct | none |\n| 2 | Old text | Quiz | x.ts:1 | fixed | now [\`Y\`](…) is said |\n\n## 02 · Event Loop\n\n0 claims checked: 0 correct, 0 fixed, 0 tightened, 0 softened, 0 match the demo.\n`;
    const [a, b] = checkRecord(md, { '01': '01-debounce' });
    assert.deepEqual([a.num, a.checked, a.correct, a.fixed, a.claims.length], ['01', 2, 1, 1, 2]);
    assert.equal(a.claims[0].claim, 'A `a | b` union');
    assert.equal(a.claims[1].change, 'now `Y` is said');
    assert.equal(b.num, '02');
  });
});

describe('comparisons', () => {
  it('reads the [n/m] titles and the RESULT lines of a demo', () => {
    const demo = 'MODEL: x\n[1/2] Calls during the incident\na  b\n-  -\n1  2\n[2/2] Page loads\n\nRESULT: incident: 3.4x calls.\n        loads: 21.9% blanked.';
    assert.deepEqual(comparisons(demo), { compares: ['Calls during the incident', 'Page loads'], result: ['incident: 3.4x calls.', 'loads: 21.9% blanked.'] });
    assert.deepEqual(comparisons('no tables'), { compares: [], result: [] });
  });
  it('the synced count is the number of comparisons the data holds', () => {
    const data = (name) => JSON.parse(fs.readFileSync(path.join(ROOT, `src/_data/fdm/${name}.json`), 'utf8'));
    const list = data('chapters');
    const meta = data('meta');
    assert.equal(meta.comparisons, list.reduce((n, c) => n + c.compares.length, 0));
    assert.equal(meta.compared, list.filter((c) => c.compares.length).length);
  });
});

describe('chapter order', () => {
  it('sorts folder names by their number, not as text', () => {
    assert.deepEqual(['96-a', '100-b', '05-c', '173-d', '34-e'].sort(byNumber), ['05-c', '34-e', '96-a', '100-b', '173-d']);
    assert.deepEqual(['part-10', 'part-02', 'part-9'].sort(byNumber), ['part-02', 'part-9', 'part-10']);
  });
  it('the synced chapters run in part order, then chapter number, so Previous and Next follow it', () => {
    const list = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/_data/fdm/chapters.json'), 'utf8'));
    const key = (c) => [c.part, Number(c.num)];
    for (let i = 1; i < list.length; i++) {
      const [pa, na] = key(list[i - 1]);
      const [pb, nb] = key(list[i]);
      assert.ok(pa < pb || (pa === pb && na < nb), `${list[i - 1].num} (part ${pa}) comes before ${list[i].num} (part ${pb})`);
    }
  });
});

describe('diagramAlt', () => {
  it('keeps the README alt text, which names the boxes', () => {
    assert.equal(diagramAlt('x\n\n![Diagram: LCP, then INP, then CLS](diagram.svg)\n', 'Web Vitals'), 'Diagram: LCP, then INP, then CLS');
  });
  it('falls back to the title when the README gives none', () => {
    assert.equal(diagramAlt('![](diagram.svg)', 'Web Vitals'), 'Diagram: Web Vitals');
  });
});
