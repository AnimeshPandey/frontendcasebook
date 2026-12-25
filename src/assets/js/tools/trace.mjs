export const ORDER = ['slow-interaction', 'long-task', 'third-party', 'forced-reflow', 'lcp', 'layout-shift'];

const LONG_MS = 50;
const SLOW_MS = 200;
const LCP_MS = 2500;
const CLS_GOOD = 0.1;
const REFLOW_MS = 5;
const TASKS = new Set(['RunTask', 'ThreadControllerImpl::RunTask', 'ThreadControllerImpl::DoWork', 'TaskQueueManager::ProcessTaskFromWorkQueue']);
const SCRIPT = new Set(['FunctionCall', 'EvaluateScript', 'TimerFire', 'EventDispatch', 'FireAnimationFrame', 'FireIdleCallback', 'RunMicrotasks', 'XHRReadyStateChange', 'XHRLoad', 'v8.compile', 'v8.compileModule', 'v8.evaluateModule', 'v8.callFunction', 'v8.run', 'V8.Execute', 'v8.produceCache', 'v8.produceModuleCache', 'CacheScript', 'V8.CompileCode', 'V8.CompileLazy', 'v8.parseOnBackground', 'v8.deserializeOnBackground', 'v8.newInstance']);
const STYLE = new Set(['UpdateLayoutTree', 'RecalculateStyles', 'ParseAuthorStyleSheet']);
const LAYOUT = new Set(['Layout', 'IntersectionObserverController::computeIntersections']);
const PAINT = new Set(['Paint', 'PaintImage', 'PrePaint', 'Layerize', 'UpdateLayer', 'UpdateLayerTree', 'CompositeLayers', 'Commit', 'Decode Image', 'Draw LazyPixelRef']);
const PARSE = new Set(['ParseHTML']);
const isGc = (n) => /GC|Gc[A-Z]|BlinkGC|ThreadState::|V8\.GC/.test(n);
const kind = (n) => (SCRIPT.has(n) ? 'scripting' : STYLE.has(n) ? 'style' : LAYOUT.has(n) ? 'layout' : PAINT.has(n) ? 'paint' : PARSE.has(n) ? 'parse' : isGc(n) ? 'gc' : 'other');
const round = (n, d = 0) => Math.round(n * 10 ** d) / 10 ** d;

function origin(url) {
  try {
    return new URL(url).origin;
  } catch {
    return null;
  }
}

function events(data) {
  const list = Array.isArray(data) ? data : data && Array.isArray(data.traceEvents) ? data.traceEvents : null;
  if (!list || !list.some((e) => e && typeof e.ph === 'string')) {
    throw new Error('This is not a performance trace. In DevTools, record in the Performance panel, then use Save trace (the down arrow) and drop the .json or .json.gz file here.');
  }
  return list;
}

function mainThread(list) {
  const names = new Map();
  for (const e of list) if (e.ph === 'M' && e.name === 'thread_name' && e.args?.name === 'CrRendererMain') names.set(`${e.pid}:${e.tid}`, { pid: e.pid, tid: e.tid });
  let pid = null;
  let page = null;
  let frame = null;
  for (const e of list) {
    if (e.name === 'TracingStartedInBrowser') {
      const main = (e.args?.data?.frames || []).find((f) => !f.parent);
      if (main) ({ processId: pid, url: page, frame } = main);
    } else if (e.name === 'FrameCommittedInBrowser' && frame && e.args?.data?.frame === frame && e.args.data.processId) {
      pid = e.args.data.processId;
      page = e.args.data.url || page;
    }
  }
  const of = [...names.values()].find((t) => t.pid === pid);
  if (of) return { ...of, page: page || null, frame };
  const busy = new Map();
  for (const e of list) if (e.ph === 'X' && names.has(`${e.pid}:${e.tid}`)) busy.set(`${e.pid}:${e.tid}`, (busy.get(`${e.pid}:${e.tid}`) || 0) + (e.dur || 0));
  const top = [...busy].sort((a, b) => b[1] - a[1])[0];
  if (!top) throw new Error('it has no main thread for a page. Record the page in the Performance panel rather than a trace of the browser alone.');
  return { ...names.get(top[0]), page: null, frame: null };
}

// Builds the call tree of one thread from complete events and gives each its self time.
function tree(list) {
  const xs = list.filter((e) => e.ph === 'X' && typeof e.dur === 'number').sort((a, b) => a.ts - b.ts || b.dur - a.dur);
  const stack = [];
  const nodes = [];
  for (const e of xs) {
    while (stack.length && stack[stack.length - 1].end <= e.ts) stack.pop();
    const parent = stack[stack.length - 1] || null;
    const node = { e, name: e.name, start: e.ts, end: e.ts + e.dur, dur: e.dur, self: e.dur, parent, task: parent ? parent.task : null };
    if (!parent && TASKS.has(e.name)) node.task = node;
    if (parent) parent.self -= Math.min(e.dur, parent.end - e.ts);
    nodes.push(node);
    stack.push(node);
  }
  for (const n of nodes) n.self = Math.max(0, n.self);
  return nodes;
}

function where(node) {
  for (let n = node; n; n = n.parent) {
    const d = n.e.args?.data;
    if (d && SCRIPT.has(n.name) && (d.url || d.functionName || n.name === 'FunctionCall')) return { name: d.functionName || (n.name === 'EvaluateScript' ? '(top level)' : null), url: d.url || null, line: d.url ? d.lineNumber ?? null : null };
  }
  return null;
}

const key = (w) => `${w.url}|${w.name}|${w.line}`;

function topScripts(nodes, limit = 3) {
  const by = new Map();
  for (const n of nodes) {
    if (kind(n.name) !== 'scripting' || !n.self) continue;
    const w = where(n);
    if (!w) continue;
    const k = key(w);
    by.set(k, { ...w, ms: (by.get(k)?.ms || 0) + n.self });
  }
  return [...by.values()].map((s) => ({ ...s, ms: round(s.ms / 1000) })).filter((s) => s.ms > 0).sort((a, b) => b.ms - a.ms).slice(0, limit);
}

function sumKind(nodes, k) {
  return nodes.reduce((t, n) => t + (kind(n.name) === k ? n.self : 0), 0);
}

function inScript(node) {
  for (let n = node.parent; n; n = n.parent) if (SCRIPT.has(n.name)) return n;
  return null;
}

// Phases as web-vitals attributes them: first input to its handler, first handler to last, last handler to the next paint.
function interactionsOf(list, base, tasks, byTask) {
  const ends = new Map();
  for (const e of list) if (e.name === 'EventTiming' && e.ph === 'e') ends.set(e.id ?? e.id2?.local ?? e.id2?.global, e.ts);
  const groups = new Map();
  for (const e of list) {
    const d = e.name === 'EventTiming' && e.ph !== 'e' ? e.args?.data : null;
    if (!d || !d.interactionId || typeof d.duration !== 'number') continue;
    const id = e.id ?? e.id2?.local ?? e.id2?.global;
    const at = (t) => e.ts + (t - d.timeStamp) * 1000;
    const it = { type: d.type, ts: e.ts, pStart: at(d.processingStart), pEnd: at(d.processingEnd), end: ends.has(id) ? ends.get(id) : e.ts + d.duration * 1000, duration: d.duration };
    (groups.get(d.interactionId) || groups.set(d.interactionId, []).get(d.interactionId)).push(it);
  }
  return [...groups.values()].map((g) => {
    g.sort((a, b) => a.ts - b.ts);
    const first = g[0];
    const pStart = first.pStart;
    const pEnd = Math.max(...g.map((x) => x.pEnd));
    const end = Math.max(...g.map((x) => x.end));
    const during = [];
    for (const t of tasks) if (t.end > pStart && t.start < pEnd) for (const n of byTask.get(t)) if (n.start >= pStart && n.start < pEnd) during.push(n);
    const blockedBy = tasks
      .map((t) => ({ t, overlap: Math.min(t.end, pStart) - Math.max(t.start, first.ts) }))
      .filter(({ t, overlap }) => overlap >= 1000 && !(t.start <= pStart && t.end > pStart))
      .sort((a, b) => b.overlap - a.overlap)
      .slice(0, 3)
      .map(({ t, overlap }) => ({ start: round((t.start - base) / 1000), duration: round(t.dur / 1000), overlap: round(overlap / 1000), top: topScripts(byTask.get(t), 1)[0] || null }));
    return {
      type: first.type,
      start: round((first.ts - base) / 1000),
      duration: round(Math.max(...g.map((x) => x.duration))),
      inputDelay: round(Math.max(0, pStart - first.ts) / 1000),
      processing: round(Math.max(0, pEnd - pStart) / 1000),
      presentation: round(Math.max(0, end - pEnd) / 1000),
      scripts: topScripts(during),
      style: round(sumKind(during, 'style') / 1000),
      layout: round(sumKind(during, 'layout') / 1000),
      blockedBy,
    };
  }).sort((a, b) => b.duration - a.duration || a.start - b.start);
}

function shiftsOf(list, base, pid) {
  const shifts = list
    .filter((e) => e.name === 'LayoutShift' && e.pid === pid && e.args?.data && !e.args.data.had_recent_input && e.args.data.is_main_frame !== false)
    .map((e) => ({ ts: e.ts, start: round((e.ts - base) / 1000), score: e.args.data.weighted_score_delta ?? e.args.data.score ?? 0, nodes: (e.args.data.impacted_nodes || []).length }))
    .sort((a, b) => a.ts - b.ts);
  let best = { score: 0, from: null, to: null };
  let win = null;
  for (const s of shifts) {
    if (!win || s.ts - win.last > 1e6 || s.ts - win.first > 5e6) win = { first: s.ts, last: s.ts, score: 0, from: s.start };
    win.last = s.ts;
    win.score += s.score;
    if (win.score > best.score) best = { score: win.score, from: win.from, to: s.start };
  }
  return { shifts: shifts.map(({ ts, ...s }) => ({ ...s, score: round(s.score, 4) })), cls: { score: round(best.score, 4), shifts: shifts.length, window: best.from == null ? null : [best.from, best.to] } };
}

export function explainTrace(data) {
  const list = events(data);
  const main = mainThread(list);
  const own = list.filter((e) => e.pid === main.pid && e.tid === main.tid);
  const navs = list.filter((e) => e.name === 'navigationStart' && e.pid === main.pid && e.args?.data?.isLoadingMainFrame && e.args.data.documentLoaderURL);
  const nav = navs[navs.length - 1] || null;
  let first = Infinity;
  let last = -Infinity;
  for (const e of own) {
    if (typeof e.ts !== 'number' || e.ph === 'M') continue;
    first = Math.min(first, e.ts);
    last = Math.max(last, e.ts + (e.dur || 0));
  }
  const base = nav ? nav.ts : first;
  const page = main.page || nav?.args.data.documentLoaderURL || null;
  const pageOrigin = page && origin(page);

  const nodes = tree(own);
  const tasks = nodes.filter((n) => n.task === n);
  const byTask = new Map();
  for (const n of nodes) if (n.task) (byTask.get(n.task) || byTask.set(n.task, []).get(n.task)).push(n);
  const longTasks = tasks.filter((t) => t.dur > LONG_MS * 1000).map((t) => {
    const inside = byTask.get(t);
    const parts = { scripting: 0, style: 0, layout: 0, paint: 0, parse: 0, gc: 0, other: 0 };
    for (const n of inside) parts[kind(n.name)] += n.self;
    for (const k of Object.keys(parts)) parts[k] = round(parts[k] / 1000);
    const top = topScripts(inside);
    const third = top.filter((s) => pageOrigin && origin(s.url) && origin(s.url) !== pageOrigin);
    return { start: round((t.start - base) / 1000), duration: round(t.dur / 1000), over: round(t.dur / 1000 - LONG_MS), parts, top, thirdParty: third.length > 0 && third[0] === top[0], origins: [...new Set(third.map((s) => origin(s.url)))] };
  }).sort((a, b) => b.duration - a.duration || a.start - b.start);

  const reflowsBy = new Map();
  let reflowCount = 0;
  let reflowUs = 0;
  for (const n of nodes) {
    if (!STYLE.has(n.name) && !LAYOUT.has(n.name)) continue;
    const s = inScript(n);
    if (!s) continue;
    const f = n.e.args?.beginData?.stackTrace?.[0];
    const w = f && f.url ? { name: f.functionName || null, url: f.url, line: f.lineNumber ?? null } : where(s) || { name: null, url: null, line: null };
    const k = key(w);
    const had = reflowsBy.get(k) || { ...w, count: 0, ms: 0 };
    had.count += 1;
    had.ms += n.dur;
    reflowsBy.set(k, had);
    reflowCount += 1;
    reflowUs += n.dur;
  }
  const reflows = { count: reflowCount, ms: round(reflowUs / 1000, 1), callers: [...reflowsBy.values()].map((c) => ({ ...c, ms: round(c.ms / 1000, 1) })).sort((a, b) => b.ms - a.ms || b.count - a.count) };

  const interactions = interactionsOf(list.filter((e) => e.pid === main.pid), base, tasks, byTask);
  const { shifts, cls } = shiftsOf(list, base, main.pid);
  const navId = nav?.args.data.navigationId;
  const ofNav = (e) => e.pid === main.pid && (navId == null || e.args?.data?.navigationId == null || e.args.data.navigationId === navId);
  const cands = list.filter((e) => e.name === 'largestContentfulPaint::Candidate' && ofNav(e) && e.args?.data?.isMainFrame !== false && e.args?.data?.isOutermostMainFrame !== false);
  const cand = cands.sort((a, b) => (a.args.data.candidateIndex ?? 0) - (b.args.data.candidateIndex ?? 0) || a.ts - b.ts).pop();
  const fcpEv = list.find((e) => e.name === 'firstContentfulPaint' && ofNav(e) && (!main.frame || !e.args?.frame || e.args.frame === main.frame));
  const lcp = nav && cand ? { ms: round((cand.ts - base) / 1000), type: cand.args.data.type || null, size: cand.args.data.size ?? null, url: cand.args.data.imageUrl || cand.args.data.url || null } : null;
  const fcp = nav && fcpEv ? round((fcpEv.ts - base) / 1000) : null;
  const worst = interactions[0] || null;

  const findings = [];
  const slow = interactions.filter((i) => i.duration > SLOW_MS);
  if (slow.length) findings.push({ id: 'slow-interaction', items: slow });
  if (longTasks.length) findings.push({ id: 'long-task', items: longTasks });
  const byOrigin = new Map();
  for (const t of longTasks) {
    for (const o of t.origins) {
      const had = byOrigin.get(o) || { origin: o, ms: 0, tasks: 0 };
      had.ms += t.top.filter((s) => origin(s.url) === o).reduce((a, s) => a + s.ms, 0);
      had.tasks += 1;
      byOrigin.set(o, had);
    }
  }
  if (byOrigin.size) findings.push({ id: 'third-party', items: [...byOrigin.values()].map((o) => ({ ...o, ms: round(o.ms) })).sort((a, b) => b.ms - a.ms) });
  if (reflows.ms >= REFLOW_MS) findings.push({ id: 'forced-reflow', items: reflows.callers });
  if (lcp && lcp.ms > LCP_MS) findings.push({ id: 'lcp', items: [lcp] });
  if (cls.score > CLS_GOOD) findings.push({ id: 'layout-shift', items: shifts });

  return {
    page,
    span: round((last - base) / 1000),
    busy: round(tasks.reduce((t, n) => t + n.dur, 0) / 1000),
    blocking: round(longTasks.reduce((t, x) => t + x.over, 0)),
    metrics: { fcp, lcp, cls, inp: worst && { duration: worst.duration, type: worst.type } },
    interactions,
    longTasks,
    reflows,
    shifts,
    findings,
  };
}

async function textOf(input) {
  if (typeof input === 'string') return input;
  const head = new Uint8Array(await input.slice(0, 2).arrayBuffer());
  if (head[0] === 0x1f && head[1] === 0x8b) return new Response(input.stream().pipeThrough(new DecompressionStream('gzip'))).text();
  return input.text();
}

// ponytail: whole-file JSON.parse; V8 strings stop near 512 MB, stream the event array if traces get that big.
export async function readTrace(input) {
  const text = await textOf(input);
  let data;
  try {
    data = JSON.parse(text);
  } catch (e) {
    throw new Error(`it is not valid JSON (${e.message}).`);
  }
  return explainTrace(data);
}

const nf = new Intl.NumberFormat('en-GB');
const plural = (n, one, many) => `${nf.format(n)} ${n === 1 ? one : many}`;
const msOf = (n) => `${nf.format(n)} ms`;
const sec = (n) => `${(n / 1000).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} s`;

function biggest(i) {
  return [['inputDelay', i.inputDelay], ['processing', i.processing], ['presentation', i.presentation]].sort((a, b) => b[1] - a[1])[0][0];
}

const FIX = {
  inputDelay: 'Most of the time went before your handler started: other tasks held the main thread. Break those tasks up and yield between them, and defer start-up work the first screen does not need.',
  processing: 'Most of the time went in your event handlers. Do the visible update first and move the rest after the next paint, by yielding with scheduler.yield() or setTimeout, or move it off the main thread.',
  presentation: 'Most of the time went after your handlers, drawing the next frame. Change less of the page at once, avoid reading layout after changing styles, and keep off-screen parts cheap with content-visibility.',
};

export const TEXT = {
  'slow-interaction': (f) => ({
    title: `${plural(f.items.length, 'slow interaction', 'slow interactions')}, the slowest ${msOf(f.items[0].duration)}`,
    why: 'An interaction over 200 ms feels slow, and INP reports the slowest of a visit. Input delay is the main thread busy with something else, processing is your event handlers, presentation delay is the style, layout and paint of the next frame.',
    fix: FIX[biggest(f.items[0])],
  }),
  'long-task': (f, r) => ({
    title: `${plural(f.items.length, 'long task', 'long tasks')}, ${msOf(r.blocking)} of blocking time`,
    why: 'While a task runs, the page cannot answer a tap or a key press, so anything over 50 ms delays the next interaction.',
    fix: 'Split the work into smaller tasks and yield between them, defer what the first screen does not need, and move heavy computation into a Web Worker.',
  }),
  'third-party': (f) => ({
    title: `Scripts from ${plural(f.items.length, 'other origin', 'other origins')} ran in long tasks`,
    why: 'Tags and widgets from other sites run on your main thread, in the same queue as your own code.',
    fix: 'Load them after the page is usable, with defer or on the first interaction, put a facade in front of heavy embeds, and remove the ones nobody reads.',
  }),
  'forced-reflow': (f, r) => ({
    title: `${plural(r.reflows.count, 'forced reflow', 'forced reflows')}, ${msOf(r.reflows.ms)}`,
    why: 'Reading a layout value such as offsetHeight or getBoundingClientRect() after changing styles makes the browser work out style and layout at once, inside your script. In a loop it happens on every pass.',
    fix: 'Read every value you need first, then make all the changes, or make the changes in requestAnimationFrame.',
  }),
  lcp: ([l]) => ({
    title: `Largest Contentful Paint at ${sec(l.ms)}`,
    why: `The largest thing on the first screen, ${l.type === 'text' ? 'a block of text' : l.type === 'image' ? 'an image' : 'an element'}, painted after the 2.5 s limit for a good LCP.`,
    fix: l.type === 'text'
      ? 'Text waits for render-blocking CSS and fonts. Inline the CSS the first screen needs and keep the font from hiding text while it loads.'
      : 'Put the image in the HTML where the preload scanner can find it, give it fetchpriority="high", and never lazy-load it.',
  }),
  'layout-shift': (f, r) => ({
    title: `CLS ${r.metrics.cls.score}, from ${plural(f.items.length, 'shift', 'shifts')}`,
    why: 'Content moved while nobody was typing or tapping, and the shifts in one window add up to more than 0.1.',
    fix: 'Reserve space for whatever arrives late: width and height on images and embeds, a min-height for banners and ads, and fallback font metrics for web fonts.',
  }),
};
