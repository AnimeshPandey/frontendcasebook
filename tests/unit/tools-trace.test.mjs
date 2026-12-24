import test from 'node:test';
import assert from 'node:assert/strict';
import { gzipSync } from 'node:zlib';
import { readFileSync } from 'node:fs';
import { explainTrace, readTrace, ORDER } from '../../src/assets/js/tools/trace.mjs';

const PID = 7;
const TID = 1;
const NAV = 1_000_000;
const ms = (n) => NAV + n * 1000;

function trace(events, { url = 'https://shop.example/', extraThreads = [] } = {}) {
  return {
    traceEvents: [
      { name: 'TracingStartedInBrowser', ph: 'I', pid: 1, tid: 1, ts: NAV - 500, args: { data: { frames: [{ frame: 'F1', url, processId: PID }] } } },
      { name: 'thread_name', ph: 'M', pid: PID, tid: TID, args: { name: 'CrRendererMain' } },
      { name: 'thread_name', ph: 'M', pid: PID, tid: 2, args: { name: 'Compositor' } },
      ...extraThreads,
      { name: 'navigationStart', ph: 'R', pid: PID, tid: TID, ts: NAV, args: { frame: 'F1', data: { isLoadingMainFrame: true, documentLoaderURL: url, navigationId: 'N1' } } },
      ...events,
    ],
  };
}
const X = (name, start, dur, args = {}, tid = TID) => ({ name, ph: 'X', pid: PID, tid, ts: ms(start), dur: dur * 1000, args });
const task = (start, dur) => X('RunTask', start, dur);
const call = (start, dur, functionName, url = 'https://shop.example/app.js', lineNumber = 10) => X('FunctionCall', start, dur, { data: { functionName, url, lineNumber, columnNumber: 3 } });

test('ORDER lists every finding id the explainer can return', () => {
  assert.deepEqual(ORDER, ['slow-interaction', 'long-task', 'third-party', 'forced-reflow', 'lcp', 'layout-shift']);
});

test('long tasks are the main thread tasks over 50 ms, with their parts and the script that ran longest', () => {
  const r = explainTrace(trace([
    task(100, 40),
    task(200, 180), call(201, 150, 'renderRows'), X('Layout', 260, 30), X('UpdateLayoutTree', 352, 20), X('MinorGC', 372, 5),
    X('RunTask', 300, 400, {}, 2),
  ]));
  assert.equal(r.longTasks.length, 1);
  const t = r.longTasks[0];
  assert.equal(t.start, 200);
  assert.equal(t.duration, 180);
  assert.equal(t.over, 130);
  assert.deepEqual(t.parts, { scripting: 120, style: 20, layout: 30, paint: 0, parse: 0, gc: 5, other: 5 });
  assert.deepEqual(t.top[0], { name: 'renderRows', url: 'https://shop.example/app.js', line: 10, ms: 120 });
  assert.equal(r.blocking, 130);
  assert.ok(r.findings.some((f) => f.id === 'long-task'));
});

test('a long task whose script comes from another origin is a third-party finding', () => {
  const r = explainTrace(trace([task(100, 120), call(100, 110, 'track', 'https://cdn.tagz.example/t.js')]));
  assert.equal(r.longTasks[0].thirdParty, true);
  const f = r.findings.find((x) => x.id === 'third-party');
  assert.deepEqual(f.items.map((x) => [x.origin, x.ms, x.tasks]), [['https://cdn.tagz.example', 110, 1]]);
});

test('layout and style inside a script are forced reflows, grouped by the caller from the stack', () => {
  const stack = (functionName, lineNumber) => ({ beginData: { stackTrace: [{ functionName, url: 'https://shop.example/app.js', lineNumber, columnNumber: 9 }] } });
  const r = explainTrace(trace([
    task(100, 60), call(100, 55, 'measure'),
    X('Layout', 110, 4, stack('measure', 42)), X('Layout', 120, 6, stack('measure', 42)), X('UpdateLayoutTree', 130, 2, stack('sizeHeader', 7)),
    task(200, 20), X('Layout', 205, 10),
  ]));
  assert.equal(r.reflows.count, 3);
  assert.equal(r.reflows.ms, 12);
  assert.deepEqual(r.reflows.callers.map((c) => [c.name, c.line, c.count, c.ms]), [['measure', 42, 2, 10], ['sizeHeader', 7, 1, 2]]);
});

test('a reflow with no stack is put on the script that was running', () => {
  const r = explainTrace(trace([task(100, 30), call(100, 25, 'onScroll', 'https://shop.example/app.js', 88), X('Layout', 110, 5)]));
  assert.deepEqual(r.reflows.callers.map((c) => [c.name, c.line]), [['onScroll', 88]]);
});

const timing = (id, type, start, { startProcessing, endProcessing, duration, interactionId }) => [
  { name: 'EventTiming', cat: 'devtools.timeline', ph: 'b', id, pid: PID, tid: TID, ts: ms(start), args: { data: { type, interactionId, timeStamp: start, processingStart: startProcessing, processingEnd: endProcessing, duration } } },
  { name: 'EventTiming', cat: 'devtools.timeline', ph: 'e', id, pid: PID, tid: TID, ts: ms(start + duration), args: {} },
];

test('an interaction runs from its first input to the paint after its last handler, split in three parts', () => {
  const r = explainTrace(trace([
    ...timing('0x1', 'pointerdown', 1000, { startProcessing: 1120, endProcessing: 1125, duration: 424, interactionId: 5 }),
    ...timing('0x2', 'pointerup', 1060, { startProcessing: 1125, endProcessing: 1126, duration: 360, interactionId: 5 }),
    ...timing('0x3', 'click', 1060, { startProcessing: 1126, endProcessing: 1385, duration: 360, interactionId: 5 }),
    ...timing('0x4', 'keydown', 3000, { startProcessing: 3001, endProcessing: 3031, duration: 48, interactionId: 9 }),
    ...timing('0x5', 'mousemove', 3200, { startProcessing: 3201, endProcessing: 3501, duration: 400, interactionId: 0 }),
    task(1000, 118), call(1000, 110, 'hydrate'),
    task(1120, 266), call(1126, 255, 'onBuyClick'), X('Layout', 1300, 40),
  ]));
  assert.equal(r.interactions.length, 2);
  const [slow, fast] = r.interactions;
  assert.deepEqual([slow.type, slow.start, slow.duration, slow.inputDelay, slow.processing, slow.presentation], ['pointerdown', 1000, 424, 120, 265, 39]);
  assert.equal(fast.type, 'keydown');
  assert.deepEqual(slow.scripts[0], { name: 'onBuyClick', url: 'https://shop.example/app.js', line: 10, ms: 215 });
  assert.equal(slow.layout, 40);
  assert.deepEqual(slow.blockedBy.map((b) => [b.start, b.overlap, b.top?.name]), [[1000, 118, 'hydrate']]);
  assert.equal(r.metrics.inp.duration, 424);
  assert.deepEqual(r.findings.find((f) => f.id === 'slow-interaction').items.map((i) => i.duration), [424]);
});

test('presentation delay uses the duration when the end event is missing, and never goes below zero', () => {
  const [b] = timing('0x9', 'keydown', 500, { startProcessing: 502, endProcessing: 532, duration: 24, interactionId: 3 });
  const r = explainTrace(trace([b]));
  assert.equal(r.interactions[0].presentation, 0);
});

test('an anonymous script with no file still counts as script', () => {
  const r = explainTrace(trace([task(10, 120), X('FunctionCall', 10, 119, { data: { functionName: '', url: '', lineNumber: 1 } })]));
  assert.deepEqual(r.longTasks[0].top[0], { name: null, url: null, line: null, ms: 119 });
});

test('work under a nested task still belongs to the outer task', () => {
  const r = explainTrace(trace([task(10, 120), X('ThreadControllerImpl::RunTask', 10, 119), call(11, 100, 'render')]));
  assert.equal(r.longTasks[0].parts.scripting, 100);
  assert.equal(r.longTasks[0].top[0].name, 'render');
});

test('CLS is the largest session window of shifts without recent input', () => {
  const shift = (at, score, recent = false) => ({ name: 'LayoutShift', ph: 'I', pid: PID, tid: TID, ts: ms(at), args: { data: { weighted_score_delta: score, score, had_recent_input: recent, impacted_nodes: [{ node_id: 1 }] } } });
  const r = explainTrace(trace([shift(500, 0.05), shift(900, 0.04), shift(1500, 0.3, true), shift(3000, 0.06), shift(3800, 0.05), shift(4500, 0.02)]));
  assert.equal(r.metrics.cls.score, 0.13);
  assert.equal(r.metrics.cls.shifts, 5);
  assert.deepEqual(r.metrics.cls.window, [3000, 4500]);
  assert.ok(r.findings.some((f) => f.id === 'layout-shift'));
});

test('LCP is the last candidate of the main frame navigation, timed from its start, and FCP comes along', () => {
  const cand = (at, i, type, size, extra = {}) => ({ name: 'largestContentfulPaint::Candidate', ph: 'R', pid: PID, tid: TID, ts: ms(at), args: { frame: 'F1', data: { candidateIndex: i, isMainFrame: true, navigationId: 'N1', type, size, ...extra } } });
  const r = explainTrace(trace([
    { name: 'firstContentfulPaint', ph: 'R', pid: PID, tid: TID, ts: ms(900), args: { frame: 'F1', data: { navigationId: 'N1' } } },
    cand(900, 1, 'text', 2000), cand(3100, 2, 'image', 90000, { imageUrl: 'https://shop.example/hero.avif' }),
  ]));
  assert.deepEqual(r.metrics.fcp, 900);
  assert.deepEqual(r.metrics.lcp, { ms: 3100, type: 'image', size: 90000, url: 'https://shop.example/hero.avif' });
  assert.ok(r.findings.some((f) => f.id === 'lcp'));
});

test('a trace with no navigation is timed from its first main thread event', () => {
  const t = trace([task(50, 70)]);
  t.traceEvents = t.traceEvents.filter((e) => e.name !== 'navigationStart');
  const r = explainTrace(t);
  assert.equal(r.longTasks[0].start, 0);
  assert.equal(r.metrics.lcp, null);
});

test('the main thread is the renderer of the main frame, even when another renderer is busier', () => {
  const other = [
    { name: 'thread_name', ph: 'M', pid: 99, tid: 1, args: { name: 'CrRendererMain' } },
    ...Array.from({ length: 5 }, (_, i) => ({ name: 'RunTask', ph: 'X', pid: 99, tid: 1, ts: ms(i * 100), dur: 90_000, args: {} })),
  ];
  const r = explainTrace(trace([task(10, 60)], { extraThreads: other }));
  assert.equal(r.longTasks.length, 1);
  assert.equal(r.page, 'https://shop.example/');
});

test('a trace saved as a bare array is read too', () => {
  const r = explainTrace(trace([task(10, 60)]).traceEvents);
  assert.equal(r.longTasks.length, 1);
});

test('wrong input gets a plain reason', async () => {
  assert.throws(() => explainTrace({ audits: {} }), /not a performance trace/);
  assert.throws(() => explainTrace({ traceEvents: [{ name: 'x', ph: 'X', pid: 1, tid: 1, ts: 1, dur: 1 }] }), /no main thread/);
  await assert.rejects(readTrace('{"oops'), /not valid JSON/);
});

test('gzipped traces, as DevTools saves them, are read', async () => {
  const gz = gzipSync(JSON.stringify(trace([task(10, 60)])));
  const r = await readTrace(new Blob([gz]));
  assert.equal(r.longTasks.length, 1);
});

test('the real sample: a Chromium 159 trace of the made-up shop page', async () => {
  const r = await readTrace(new Blob([readFileSync(new URL('../fixtures/tools/trace/shop-trace.json.gz', import.meta.url))]));
  assert.equal(r.page, 'http://127.0.0.1:62515/');
  assert.deepEqual(r.findings.map((f) => f.id), ['slow-interaction', 'long-task', 'third-party', 'forced-reflow', 'layout-shift']);
  const [tap] = r.interactions;
  assert.deepEqual([tap.type, tap.duration, tap.inputDelay, tap.processing, tap.presentation], ['pointerdown', 322, 93, 179, 49]);
  assert.equal(tap.scripts[0].name, 'onAddClick');
  assert.equal(tap.blockedBy[0].duration, 120);
  assert.deepEqual(r.longTasks.map((t) => [t.duration, t.top[0].name]), [[185, 'onAddClick'], [143, '(top level)'], [120, null], [90, 'track']]);
  assert.deepEqual(r.findings.find((f) => f.id === 'third-party').items.map((o) => o.origin), ['http://localhost:62515']);
  assert.deepEqual([r.reflows.count, r.reflows.callers[0].name, r.reflows.callers[0].line], [601, 'measureRows', 21]);
  assert.deepEqual([r.metrics.cls.score, r.metrics.lcp.type], [0.1215, 'text']);
});
