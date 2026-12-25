import { describe, it, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { createRequire } from 'node:module';
import { transformSync } from 'esbuild';
import { CodeError, loadParser, prepareFiles, prepareGiven, prepareModule, buildDocument, sizeOf } from '../../src/assets/js/challenges/prepare.js';
import { readMessage } from '../../src/assets/js/challenges/frames.js';
import { createStore, KEY } from '../../src/assets/js/challenges/store.js';
import { assemble, validOrder } from '../../src/assets/js/challenges/blocks.js';
import { lineDiff, replaySummary, reviewPrompt } from '../../src/assets/js/challenges/review.js';
import * as interview from '../../src/assets/js/challenges/interview.js';

const ROOT = path.join(import.meta.dirname, '../..');
const { loadChallenge, LEVELS } = createRequire(import.meta.url)('../../lib/challenges.js');
const slugs = fs.readdirSync(path.join(ROOT, 'src/challenges'), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
const FILES = ['main.js', 'station.js'];
const wrong = (code, message, line) => assert.throws(() => prepareModule('main.js', code, FILES), (e) => e instanceof CodeError && e.message.includes(message) && e.line === line);

before(loadParser);

describe('prepareModule', () => {
  it('puts a check in every kind of loop, braces or not', () => {
    const out = prepareModule('main.js', 'for (;;) a();\nwhile (x) { b() }\ndo c(); while (y)\nfor (const k in o) d();\nfor (const v of l) { e() }\nfor (;;) while (1);', FILES);
    assert.equal(out.match(/__casebookLoop\("main\.js line \d"\);/g).length, 7);
    assert.match(out, /for \(;;\) \{__casebookLoop\("main\.js line 1"\);a\(\);\}/);
    assert.match(out, /for \(;;\) \{__casebookLoop\("main\.js line 6"\);while \(1\) ?\{__casebookLoop\("main\.js line 6"\);;\}\}/);
  });
  it('keeps every line where it was, and leaves strings alone', () => {
    const code = 'const a = "for (;;) x(); import \'./nope.js\'";\n\n/* while (1) */\nfor (;;)\n  b();\n';
    const out = prepareModule('main.js', code, FILES);
    assert.equal(out.split('\n').length, code.split('\n').length);
    assert.ok(out.startsWith(code.split('\n').slice(0, 3).join('\n')));
  });
  it('points imports at the challenge and refuses the rest', () => {
    assert.equal(prepareModule('main.js', "import { a } from './station.js'; export * from './station.js'; import('./station.js');", FILES),
      'import { a } from "casebook-files/station.js"; export * from "casebook-files/station.js"; import("casebook-files/station.js");');
    wrong("\nimport x from 'https://example.com/x.js';", "can't be imported here", 2);
    wrong("import x from './styles.css';", 'There is no file called', 1);
    wrong("import x from '../station.js';", "can't be imported here", 1);
    wrong('const a = ;', 'Unexpected token', 1);
    wrong('['.repeat(60_000), 'nested too deeply', 1);
  });
});

describe('prepareFiles', () => {
  it('refuses scripts in the page and sizes text in bytes', () => {
    assert.throws(() => prepareFiles({ 'index.html': '<p>\n<SCRIPT src=x>', 'main.js': '' }), (e) => e.file === 'index.html' && e.line === 2);
    assert.equal(sizeOf({ a: 'é', b: '🚄' }), 6);
  });
  it('leaves the given files as they are, apart from their imports', () => {
    assert.equal(prepareGiven("import { first } from './starter/station.js';\nfor (;;) x();"), "import { first } from 'casebook-files/station.js';\nfor (;;) x();");
  });
});

describe('buildDocument', () => {
  const build = (main, config = {}) => buildDocument(prepareFiles({ 'index.html': '<p>hi</p>', 'styles.css': 'p{}</style><script>bad()</script>', 'main.js': main }), { runtime: 'go("</script>")', tape: 'export default {}', config });
  it('locks the frame down, with no nonce for an import to inherit', () => {
    const doc = build('');
    assert.match(doc, /default-src 'none'; script-src 'unsafe-inline' data:; worker-src 'none'; style-src 'unsafe-inline'; img-src data:; form-action 'none'; base-uri 'none'/);
    assert.doesNotMatch(doc, /nonce|allow-same-origin/);
  });
  it('lets no text close a script early', () => {
    const doc = build('const a = "</script><script>alert(1)</script><!--";');
    assert.equal(doc.match(/<script/g).length, 5);
    assert.equal(doc.match(/<\/script>/g).length, 5);
  });
});

describe('readMessage', () => {
  const frame = {};
  const say = (data, source = frame) => readMessage({ source, data }, frame, 'key');
  it('drops anything from elsewhere, without the key, or of an unknown kind', () => {
    assert.equal(say({ token: 'key', type: 'ready' }, {}), null);
    assert.equal(say({ token: 'no', type: 'ready' }), null);
    for (const type of ['toString', '__proto__', 'eval', 7, null]) assert.equal(say({ token: 'key', type }), null);
    for (const data of [null, 'x', 4, undefined]) assert.equal(say(data), null);
    assert.equal(readMessage({ source: null, data: { token: 'key', type: 'ready' } }, null, 'key'), null);
  });
  it('keeps only known fields, as text, cut to length', () => {
    assert.deepEqual(say({ token: 'key', type: 'ready', run: 'x' }), { type: 'ready' });
    const out = say({ token: 'key', type: 'result', pass: 1, what: { a: 1 }, expected: 'x'.repeat(5000), steps: Array(500).fill(1) });
    assert.equal(out.pass, false);
    assert.equal(out.what, '[object Object]');
    assert.equal(out.expected.length, 2000);
    assert.equal(out.steps.length, 60);
    assert.equal(out.steps[0], '1');
  });
});

describe('the saved code', () => {
  const shape = { names: ['main.js'], stages: 5 };
  const storage = (start) => ({ data: start, getItem() { return this.data; }, setItem(_, v) { this.data = v; } });
  it('survives damaged data', () => {
    for (const text of [null, 'x', '[]', '7', '{"a":[]}', '{"a":{"files":7,"opened":"9","view":9,"runs":{},"mode":"x","order":[1]}}']) {
      const { state } = createStore('a', shape, storage(text));
      assert.deepEqual([state.files, state.opened, state.view, state.runs, state.mode, state.order], [{}, 1, 1, [], null, {}]);
    }
    const good = { at: 5, stage: 1, passed: ['t'], files: { 'main.js': 'x' } };
    const runs = [1, null, { at: 'x', stage: 1, passed: [], files: {} }, { at: 1, stage: 1, passed: 'all', files: {} }, { at: 1, stage: 1, passed: [], files: 3 }, good];
    assert.deepEqual(createStore('a', shape, storage(JSON.stringify({ a: { runs } }))).state.runs, [good]);
  });
  it('keeps the last good copy when the code is too big, and drops old runs first', () => {
    const disk = storage(JSON.stringify({ other: { files: {} } }));
    const store = createStore('a', shape, disk);
    store.state.files['main.js'] = 'x'.repeat(30_000);
    for (let i = 0; i < 80; i += 1) store.state.runs.push({ at: i, files: { 'main.js': 'y'.repeat(10_000) } });
    assert.equal(store.save(), 'saved');
    assert.ok(disk.data.length < 110_000);
    assert.equal(store.state.runs.at(-1).at, 79);
    assert.ok(store.state.runs.length > 2);
    store.state.files['main.js'] = 'x'.repeat(200_000);
    assert.equal(store.save(), 'big');
    assert.equal(JSON.parse(disk.data).a.files['main.js'].length, 30_000);
    assert.ok(JSON.parse(disk.data).other);
    disk.setItem = () => { throw new Error('full'); };
    store.state.files = {};
    assert.equal(store.save(), 'blocked');
    assert.equal(KEY, 'casebook-challenges-v1');
  });
});

describe('the record of runs', () => {
  const tests = [{ id: 'a', name: 'First', stage: 1 }, { id: 'b', name: 'Second', stage: 1 }, { id: 'c', name: 'Third', stage: 2 }];
  const min = 60_000;
  it('says how long each stage took and which test failed most', () => {
    const runs = [
      { at: 0, stage: 1, passed: [] },
      { at: 4 * min, stage: 1, passed: ['a', 'b'] },
      { at: 10 * min, stage: 2, passed: ['a', 'b'] },
      { at: 25 * min, stage: 2, passed: ['a', 'b'] },
    ];
    assert.equal(replaySummary(runs, tests), '4 runs over 25 minutes. Stage 2 took 21 of them. \u201cThird\u201d failed 2 times.');
    assert.equal(replaySummary(runs.slice(0, 1), tests), '1 run. \u201cFirst\u201d failed 1 time.');
    assert.equal(replaySummary([{ at: 0, stage: 1, passed: ['a', 'b'] }, { at: 30_000, stage: 1, passed: ['a', 'b'] }], tests), '2 runs within a minute.');
    assert.equal(replaySummary([], tests), '');
  });
  it('marks the lines that changed, and only those', () => {
    const kinds = (a, b) => lineDiff(a, b).map((l) => `${l.kind[0]}${l.text}`);
    assert.deepEqual(kinds('a\nb\nc', 'a\nB\nc\nd'), ['sa', 'rb', 'aB', 'sc', 'ad']);
    assert.deepEqual(kinds('', 'x'), ['ax']);
    assert.deepEqual(kinds('same', 'same'), ['ssame']);
    const long = Array.from({ length: 3000 }, (_, i) => `line ${i}`);
    const changed = lineDiff(long.join('\n'), long.map((l, i) => (i % 2 ? l : `${l}!`)).join('\n'));
    assert.equal(changed.filter((l) => l.kind === 'added').length, 2999, 'too big to match line by line, so the changed middle is marked whole');
    assert.equal(changed.at(-1).kind, 'same');
  });
});

describe('the interview clock', () => {
  const MIN = 60_000;
  it('counts only the time it runs', () => {
    let clock = interview.startInterview(0);
    clock = interview.pause(clock, 10 * MIN);
    assert.equal(interview.timeLeft(clock, 45, 99 * MIN), 35 * MIN);
    clock = interview.resume(clock, 100 * MIN);
    assert.equal(interview.timeLeft(clock, 45, 101 * MIN), 34 * MIN);
    assert.equal(interview.timeLeft(clock, 45, 900 * MIN), 0);
  });
  it('hands out stages evenly and warns at ten, one and none', () => {
    const at = (m) => interview.stageByClock(interview.startInterview(0), 45, 5, m * MIN);
    assert.deepEqual([0, 8.9, 9, 36, 45, 90].map(at), [1, 1, 2, 5, 5, 5]);
    assert.equal(interview.crossed(10 * MIN + 1, 10 * MIN), 10);
    assert.equal(interview.crossed(10 * MIN, 9 * MIN), null);
    assert.equal(interview.crossed(500, 0), 0);
    assert.equal(interview.clockFace(45 * MIN), '45:00');
    assert.equal(interview.clockFace(59_001), '1:00');
  });
});

for (const slug of slugs) {
  describe(`challenge: ${slug}`, () => {
    const c = loadChallenge(slug);
    it('has an answer and a finish line for each level', () => {
      for (const level of LEVELS) {
        assert.ok(c.solutions[level]['main.js']);
        assert.ok(c.answers[level]);
        assert.ok(c.goal[level] >= 1 && c.goal[level] <= c.stages.length);
      }
      assert.ok(c.solutions[c.demo]);
    });
    it('has tests, hints and phone work for every stage', () => {
      for (const stage of c.stages) {
        assert.ok(stage.tests.length, `stage ${stage.number} has a test`);
        assert.equal(stage.hints.length, 3);
        const { question, blocks } = stage.phone;
        assert.ok(question || blocks, `stage ${stage.number} has something to do on a phone`);
        if (question) assert.equal(question.options.filter((o) => o.right).length, 1);
      }
      assert.equal(new Set(c.tests.map((t) => t.id)).size, c.tests.length);
    });
    it('links only to live cases', () => {
      assert.equal(c.cases.length, JSON.parse(fs.readFileSync(path.join(ROOT, 'src/challenges', slug, 'challenge.json'), 'utf8')).cases.length);
      const named = fs.readFileSync(path.join(ROOT, 'src/challenges', slug, 'tests.js'), 'utf8').match(/case: '([\w-]+)'/g) ?? [];
      assert.equal(c.tests.filter((t) => t.case).length, named.length);
    });
    it('gives blocks that build a file which parses, whatever is picked', () => {
      for (const stage of c.client.stages) {
        for (const lines of [[], stage.blocks ?? [], [...(stage.blocks ?? []), ...(stage.extra ?? [])]]) {
          const main = assemble(stage.base, lines);
          assert.doesNotMatch(main, /\/\* blocks \*\//);
          prepareFiles({ ...c.starter, 'main.js': main }, { trusted: c.given });
        }
      }
      assert.deepEqual(validOrder([2, 2, 9, -1, 'x', 0], 3), [2, 0]);
      assert.deepEqual(validOrder({ 0: 1 }, 3), []);
    });
    it('makes a review prompt that asks for questions first', () => {
      const outcomes = [{ id: c.tests[0].id, pass: false, what: 'the flaps', expected: '31', actual: '0' }];
      const text = reviewPrompt({ title: 'T', review: c.client.review, level: 'mid', stage: 2, files: { ...c.starter, 'main.js': 'mine();' }, starter: c.starter, outcomes, tests: c.client.tests });
      assert.match(text, /Ask me questions/);
      assert.match(text, /mine\(\);/);
      assert.match(text, /expected "31", got "0"/);
      assert.ok(text.includes(c.rubric[0].mid) && !text.includes(c.rubric[0].staff));
      assert.ok(text.includes(c.stages[1].title) && !text.includes(c.stages[2].title));
      assert.ok(!text.includes('### index.html'));
    });
  });
}

describe('the size budget', () => {
  const dir = path.join(ROOT, 'src/assets/js/challenges');
  const runner = path.join(dir, 'runner.js');
  const imports = (file, pattern) => [...fs.readFileSync(file, 'utf8').matchAll(pattern)].map((m) => path.resolve(path.dirname(file), m[1]));
  const reach = (files, pattern) => {
    const seen = new Set();
    const visit = (file) => { if (!seen.has(file)) { seen.add(file); imports(file, pattern).forEach(visit); } };
    files.forEach(visit);
    return seen;
  };
  // The deploy minifies every file, so this does too.
  const weigh = (files) => [...files].reduce((sum, f) => sum + zlib.gzipSync(transformSync(fs.readFileSync(f, 'utf8'), { minify: true, charset: 'utf8' }).code).length, 0);
  const page = reach([runner], /\bfrom '(\.[^']+)'/g);
  const runtime = [...fs.readFileSync(path.join(dir, 'frames.js'), 'utf8').match(/RUNTIME = \[([^\]]+)\]/)[1].matchAll(/'([^']+)'/g)].map((m) => path.resolve(dir, m[1]));
  const coding = [...reach([runner, ...runtime], /(?:\bfrom |\bimport\()'(\.[^']+)'/g)].filter((f) => !page.has(f));

  it('stays under 200 KB over the wire once someone starts coding', () => {
    assert.ok(coding.some((f) => f.endsWith('codemirror.js')) && coding.some((f) => f.endsWith('tester.js')));
    const total = weigh(coding) + weigh([path.join(dir, 'agent.js'), path.join(import.meta.dirname, '../../packages/agent-tape/core.js')]);
    assert.ok(total < 200 * 1024, `${(total / 1024).toFixed(1)} KB`);
  });
  it('keeps the page itself under 20 KB before anyone starts', () => {
    const total = weigh(page);
    assert.ok(total < 20 * 1024, `${(total / 1024).toFixed(1)} KB`);
  });
});

describe('the challenges page', () => {
  it('lists every challenge folder once, each with a title and a description', () => {
    const list = createRequire(import.meta.url)('../../src/_data/challengeList.js');
    const dir = path.join(import.meta.dirname, '../../src/challenges');
    const folders = fs.readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
    assert.deepEqual(list.map((c) => c.slug).sort(), folders.sort());
    for (const c of list) assert.ok(c.title && c.description && c.level && c.minutes, c.slug);
  });
});
