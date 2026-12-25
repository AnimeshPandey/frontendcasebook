import { CodeError, MAX_BYTES, loadParser, prepareFiles, sizeOf } from './prepare.js';
import { loadRuntime, openFrame, runTest } from './frames.js';
import { assemble, createBlocks, validOrder } from './blocks.js';
import { createStore } from './store.js';
import { lineDiff, replaySummary, reviewPrompt } from './review.js';
import * as interview from './interview.js';

const root = document.querySelector('[data-challenge]');
const data = JSON.parse(document.getElementById('challenge-data').textContent);
const $ = (name) => root.querySelector(`[data-${name}]`);
const $$ = (name) => [...root.querySelectorAll(`[data-${name}]`)];
const make = (tag, props = {}, ...kids) => {
  const el = Object.assign(document.createElement(tag), props);
  el.append(...kids);
  return el;
};
const pause = (ms) => new Promise((done) => { setTimeout(done, ms); });

const names = Object.keys(data.starter);
const total = data.stages.length;
const title = root.querySelector('h1').textContent;
const scripts = (files) => Object.keys(files).filter((n) => n.endsWith('.js'));
const store = createStore(data.slug, { names: names.filter((n) => !data.given.includes(n)), stages: total });
const { state } = store;
const unfinished = state.running;

const level = () => window.CasebookTone?.getTone() ?? 'junior';
const calmSite = () => window.CasebookPrefs?.reducedMotion() ?? false;
const onPhone = matchMedia('(max-width: 819px)');
// Never smooth: Safari can drop the scroll, and it stops the frames it can't see.
const scrollTo = (el) => el.scrollIntoView({ block: 'start', behavior: 'instant' });
const tell = (el, text) => {
  el.textContent = text;
  el.hidden = !text;
};

let editor = null;
let blocks = null;
let busy = false;
let last = null;
let live = [];
let watching = null;
let started = false;

// Saving

function save() {
  const outcome = store.save();
  tell($('save-notice'), {
    big: 'Your code is over the 100 KB this page can keep, so your last saved version stays as it was. Copy this one somewhere safe, or cut it down.',
    blocked: 'This browser is not letting the page save. Your code is lost when you close the tab, so copy it somewhere safe.',
  }[outcome] ?? '');
}

const setRunning = (on) => {
  state.running = on;
  save();
};
const leave = () => { if (state.running && !busy) setRunning(false); };
addEventListener('pagehide', leave);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) leave();
  else if (live.length) setRunning(true);
});

// Code

function currentFiles() {
  if (state.mode !== 'blocks') return { ...data.starter, ...state.files };
  const { base, files } = data.stages[state.view - 1];
  return { ...data.starter, ...files, 'main.js': blocks ? assemble(base, blocks.lines()) : base };
}

function showFile(name) {
  editor.show(name);
  for (const button of $('files').children) button.setAttribute('aria-pressed', button.dataset.file === name);
}

async function loadEditor() {
  const { createEditor } = await import('./editor.js');
  if (editor) return;
  editor = createEditor($('editor'), {
    files: { ...data.starter, ...state.files },
    given: data.given,
    onChange(name, text) {
      if (text === data.starter[name]) delete state.files[name];
      else state.files[name] = text;
      saveSoon();
    },
    onRun() { run(); return true; },
  });
  const order = ['main.js', ...names.filter((n) => n !== 'main.js')];
  $('files').replaceChildren(...order.map((name) => {
    const button = make('button', { type: 'button', className: 'ch-btn', textContent: name, onclick: () => showFile(name) });
    button.dataset.file = name;
    return button;
  }));
  showFile('main.js');
}
let soon;
const saveSoon = () => {
  clearTimeout(soon);
  soon = setTimeout(save, 400);
};

let wanted;
async function setMode(mode) {
  wanted = mode;
  if (mode === 'type') {
    if (state.mode === 'blocks' && state.view > 1 && !state.files['main.js']) {
      const main = currentFiles()['main.js'];
      if (main !== data.starter['main.js']) state.files['main.js'] = main;
    }
    try {
      await loadEditor();
    } catch {
      return tell($('save-notice'), 'The editor did not load. Check your connection and try again.');
    }
    if (wanted !== mode) return;
  }
  state.mode = mode;
  root.classList.toggle('is-typing', mode === 'type');
  root.classList.toggle('is-blocks', mode === 'blocks');
  $('typing').hidden = mode !== 'type';
  for (const button of $$('mode')) button.setAttribute('aria-pressed', button.dataset.mode === mode);
  drawBlocks();
  save();
}

function drawBlocks() {
  const stage = data.stages[state.view - 1];
  const host = $('blocks');
  blocks = null;
  host.hidden = state.mode !== 'blocks';
  if (host.hidden) return;
  host.replaceChildren();
  if (stage.blocks) {
    state.order[state.view] = validOrder(state.order[state.view], stage.blocks.length + stage.extra.length);
    const board = make('div');
    const said = make('p', { className: 'visually-hidden' });
    said.setAttribute('role', 'status');
    blocks = createBlocks(board, {
      stage,
      order: state.order[state.view],
      say: (text) => { said.textContent = text; },
      onChange(order) {
        state.order[state.view] = order;
        save();
        whole.querySelector('pre code').textContent = currentFiles()['main.js'];
      },
    });
    host.append(board, said);
  }
  const whole = make('details', {}, make('summary', {}, 'See the whole of ', make('code', { textContent: 'main.js' })),
    make('pre', { tabIndex: 0 }, make('code', { textContent: currentFiles()['main.js'] })));
  host.append(whole);
}

// Stages

function drawNav() {
  const chips = Array.from({ length: state.opened }, (_, i) => {
    const n = i + 1;
    const button = make('button', { type: 'button', className: 'ch-btn', textContent: `Stage ${n}`, onclick: () => showStage(n, true) });
    if (n === state.view) button.setAttribute('aria-current', 'step');
    return button;
  });
  if (state.opened < total && !state.interview) {
    chips.push(make('button', { type: 'button', className: 'ch-btn', textContent: `Open stage ${state.opened + 1}`, onclick: () => openNext(true) }));
  }
  $('stage-nav').hidden = false;
  $('stage-nav').replaceChildren(...chips);
}

function showStage(n, focus) {
  state.view = n;
  if (data.dark) $('dark').checked = n >= data.dark;
  for (const el of $$('stage')) el.classList.toggle('is-current', Number(el.dataset.stage) === n);
  drawNav();
  drawBlocks();
  clearResults();
  $('summary').textContent = 'Press Run to check this stage.';
  save();
  if (focus) {
    const heading = document.getElementById(`ch-stage-${n}`);
    heading.focus({ preventScroll: true });
    scrollTo($('stage-nav'));
  }
}

function openNext(focus) {
  state.opened = Math.min(total, state.opened + 1);
  showStage(focus ? state.opened : state.view, focus);
}

// Frames

function closeFrames() {
  for (const frame of live) frame.close();
  live = [];
  $('preview').classList.remove('is-comparing', 'is-difference');
}

const partsOf = (files) => prepareFiles(files, { trusted: scripts(files) });
const demoParts = partsOf({ ...data.starter, ...data.demo });

function openPreview(parts, code) {
  closeFrames();
  $('preview-empty').hidden = true;
  const reduced = $('calm').checked;
  const dark = lightsOut();
  $('preview').classList.toggle('is-dark', dark);
  if (data.dark) {
    $('dark-panel').hidden = !dark;
    showFocus({ text: '' });
    $('dark-said').textContent = 'Nothing yet.';
  }
  if (data.longest) $('longest').hidden = true;
  const open = (which, titleText, onMessage) => new Promise((done) => {
    const timer = setTimeout(() => done('slow'), 4000);
    const answer = (value) => { clearTimeout(timer); done(value); };
    const frame = openFrame($('preview'), which, {
      title: titleText, runtime: dark ? code.dark : code.preview, net: code.net, agent: code.agent, tape: data.tape, config: { reduced, longest: data.longest },
      onMessage(message) {
        if (message.type === 'ready') answer('ready');
        if (message.type === 'stuck') answer('stuck');
        onMessage?.(message);
      },
    });
    live.push(frame);
  });
  const mine = open(parts, `Your ${data.noun}`, (message) => {
    if (message.type === 'stuck') {
      closeFrames();
      setRunning(false);
      showProblem({ message: stuckText(message.where), file: 'main.js', line: Number(message.where.split(' ').pop()) });
    }
    if (message.type === 'error') showProblem(message);
    if (message.type === 'log') addLog(message);
    if (message.type === 'focus') showFocus(message);
    if (message.type === 'said') $('dark-said').textContent = message.text;
    if (message.type === 'longest') {
      $('longest').hidden = false;
      $('longest-ms').textContent = `${message.ms} ms`;
    }
  });
  if (!$('compare').checked || dark) return mine;
  $('preview').classList.add('is-comparing');
  $('preview').classList.toggle('is-difference', $('difference').checked);
  const theirs = open(demoParts, `The finished ${data.noun}, laid over yours`);
  return mine.then((first) => (first === 'stuck' ? first : theirs.then(() => first)));
}

const lightsOut = () => Boolean(data.dark) && $('dark').checked;
function showFocus({ text, x = 0, y = 0, w = 0, h = 0 }) {
  if (!data.dark) return;
  $('dark-focus').textContent = text || 'Nothing has focus. Press Tab in the preview, or Next.';
  $('dark-ring').hidden = !text;
  Object.assign($('dark-ring').style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` });
}

const stuckText = (where) => `The loop at ${where} was still going after 1.5 seconds, so it was stopped.`;

async function refreshPreview() {
  if (!last || busy) return;
  stopWatching(false);
  clearLogs();
  await openPreview(last.parts, await loadRuntime(data));
  live.forEach((frame) => frame.go());
}

// Results

function clearLogs() {
  $('console').hidden = true;
  $('console').querySelector('ol').replaceChildren();
}

function clearResults() {
  $('summary').textContent = '';
  $('results').replaceChildren();
  $('next').hidden = true;
  $('problem').hidden = true;
  editor?.mark(null);
  clearLogs();
}

function addLog({ level: kind, message }) {
  const list = $('console').querySelector('ol');
  list.append(make('li', { className: `is-${kind}`, textContent: message }));
  $('console').hidden = false;
  $('console').querySelector('summary').textContent = `Console (${list.children.length})`;
}

function showProblem({ message, file, line }) {
  const box = $('problem');
  if (!box.hidden) return;
  const source = file && line ? (last?.files ?? currentFiles())[file]?.split('\n')[line - 1]?.trim().slice(0, 200) : '';
  box.replaceChildren(make('p', {}, make('strong', { textContent: file && line ? `${file}, line ${line}` : 'Something went wrong' })), make('p', { textContent: message }));
  if (source) box.append(make('pre', { tabIndex: 0 }, make('code', { textContent: source })));
  if (line && state.mode === 'type' && names.includes(file)) {
    showFile(file);
    editor.mark({ line, message });
    box.append(make('button', { type: 'button', className: 'ch-btn', textContent: `Go to line ${line}`, onclick: () => { showFile(file); editor.mark({ line, message }); editor.goTo(line); } }));
  }
  box.hidden = false;
}

const shown = (text) => make('code', { textContent: text === '' ? '(nothing)' : text });

function resultItem(outcome) {
  const test = data.tests.find((t) => t.id === outcome.id);
  const li = make('li', { className: outcome.pass ? 'is-passed' : 'is-failed' },
    make('p', {}, make('span', { className: 'ch-mark', textContent: outcome.pass ? '✓ Passed' : '✗ Failed' }), ' ', test.name));
  if (outcome.pass) return li;
  li.append(make('p', { className: 'ch-quiet', textContent: `${outcome.what[0].toUpperCase()}${outcome.what.slice(1)}` }),
    make('dl', { className: 'ch-diff' }, make('div', {}, make('dt', { textContent: 'Expected' }), make('dd', {}, shown(outcome.expected))),
      make('div', {}, make('dt', { textContent: 'Got' }), make('dd', {}, shown(outcome.actual)))));
  const tools = make('div', { className: 'ch-row' });
  if (outcome.steps?.length) {
    const button = make('button', { type: 'button', className: 'ch-btn', textContent: 'Watch', onclick: () => watch(outcome) });
    button.setAttribute('aria-label', `Watch: ${test.name}`);
    tools.append(button);
  }
  if (test.case) tools.append(make('a', { href: test.case.url, textContent: `Read the case: ${test.case.title}` }));
  li.append(tools);
  return li;
}

function showResults(outcomes) {
  const passed = outcomes.filter((o) => o.pass).length;
  const all = passed === outcomes.length;
  const here = (o) => data.tests.find((t) => t.id === o.id).stage === state.view;
  const earlier = outcomes.filter((o) => !here(o));
  const broken = earlier.filter((o) => !o.pass);
  $('results').replaceChildren(...[...outcomes.filter(here), ...broken].map(resultItem));
  if (earlier.length && !broken.length) {
    $('results').append(make('li', { className: 'is-passed' }, make('p', {}, make('span', { className: 'ch-mark', textContent: '✓ Passed' }), ` All ${earlier.length} tests from earlier stages`)));
  }
  let text = `${passed} of ${outcomes.length} passed.`;
  if (all && state.interview && !state.interview.done && state.view === state.opened && state.opened < total) {
    state.opened += 1;
    drawNav();
    text += ` Stage ${state.opened} has arrived.`;
  } else if (all && state.view === data.goal[level()]) {
    text += state.view === total ? ' That is the whole challenge.' : ' That is the finish line for your level. The next stage is there if you want it.';
  }
  const { blocks: right } = data.stages[state.view - 1];
  if (all && blocks && state.order[state.view].some((i) => i >= right.length)) text += ' But one block you used is wrong. It causes trouble in the next stage, so see if you can find it now.';
  $('summary').textContent = text;
  if (!all) return;
  const button = $('next-stage');
  const end = state.view === total;
  button.textContent = end ? 'Check yourself' : state.view < state.opened ? `Go to stage ${state.view + 1}` : `Open stage ${state.view + 1}`;
  button.onclick = () => {
    if (end) return finish();
    if (state.view < state.opened) showStage(state.view + 1, true);
    else openNext(true);
  };
  $('next').hidden = false;
}

// Running

async function run() {
  if (busy) return;
  busy = true;
  const button = $('run');
  button.setAttribute('aria-disabled', 'true');
  button.textContent = 'Running…';
  stopWatching(false);
  closeFrames();
  clearResults();
  $('preview-empty').hidden = false;
  last = null;
  const outcomes = [];
  try {
    const files = currentFiles();
    if (sizeOf(files) > MAX_BYTES) throw new CodeError('This is over 100 KB, which is more than the page will run. Cut it down and press Run again.');
    const parts = prepareFiles(files, { trusted: data.given });
    last = { parts, files, outcomes };
    setRunning(true);
    await pause(30);
    const code = await loadRuntime(data);
    const tests = data.tests.filter((t) => t.stage <= state.view);
    let stuck = (await openPreview(parts, code)) === 'stuck';
    for (const test of tests) {
      if (stuck) break;
      const outcome = await runTest($('test-host'), parts, { code, tape: data.tape, tests: data.testSource, test });
      if (outcome.stuck) {
        stuck = true;
        closeFrames();
        showProblem({ message: stuckText(outcome.stuck), file: 'main.js', line: Number(outcome.stuck.split(' ').pop()) });
      } else outcomes.push(outcome);
    }
    if (stuck) {
      last.outcomes = [];
      $('summary').textContent = 'Stopped. The tests did not finish.';
    } else {
      state.passed = outcomes.filter((o) => o.pass).map((o) => o.id);
      state.runs.push({ at: Date.now(), stage: state.view, passed: state.passed, files: Object.fromEntries(Object.entries(files).filter(([n, text]) => text !== data.starter[n])) });
      const early = outcomes.find((o) => o.problems.length)?.problems[0];
      if (early) showProblem(early);
      showResults(outcomes);
      drawReplay();
    }
    live.forEach((frame) => frame.go());
  } catch (e) {
    if (!(e instanceof CodeError)) console.error(e);
    closeFrames();
    $('summary').textContent = 'Nothing was run.';
    showProblem(e instanceof CodeError ? e : { message: 'The runner did not load. Check your connection and press Run again.' });
  }
  setRunning(live.length > 0);
  busy = false;
  button.removeAttribute('aria-disabled');
  button.textContent = 'Run';
  if (onPhone.matches) scrollTo(last ? root.querySelector('[data-panel="preview"]') : root.querySelector('[data-panel="results"]'));
}

// Watch

async function watch(outcome, until) {
  const test = data.tests.find((t) => t.id === outcome.id);
  const steps = outcome.steps.length;
  const still = until ?? (calmSite() && !watching ? 1 : undefined);
  closeFrames();
  clearLogs();
  watching = { outcome, at: still ?? 0 };
  $('preview-title').textContent = `Watching: ${test.name}`;
  $('preview-tools').hidden = true;
  $('watch').hidden = false;
  $('watch-diff').hidden = true;
  const code = await loadRuntime(data);
  const line = (at, label) => {
    $('watch-step').textContent = `Step ${at} of ${steps}: ${label}`;
    $('watch-back').setAttribute('aria-disabled', at <= 1);
    $('watch-next').setAttribute('aria-disabled', at >= steps);
  };
  const watched = openFrame($('preview'), last.parts, {
    title: 'Watch the failed test', runtime: code.test, net: code.net, agent: code.agent, tape: data.tape, tests: data.testSource,
    config: { watch: true, test: test.id, reduced: Boolean(test.reduced), until: still, variant: test.variant },
    onMessage(message) {
      if (message.type === 'step') {
        watching.at = message.index + 1;
        line(watching.at, message.label);
      }
      if (message.type === 'result') {
        line(steps, `${outcome.steps[steps - 1]}. This is where it goes wrong.`);
        watching.at = steps;
        $('watch-diff').replaceChildren(
          make('div', {}, make('dt', { textContent: 'Expected' }), make('dd', {}, shown(message.expected))),
          make('div', {}, make('dt', { textContent: 'Got' }), make('dd', {}, shown(message.actual))));
        $('watch-diff').hidden = false;
      }
    },
  });
  watched.frame.style.width = test.width ? `${test.width}px` : '';
  live.push(watched);
  if (until === undefined) {
    const panel = root.querySelector('[data-panel="preview"]');
    panel.focus({ preventScroll: true });
    scrollTo(panel);
  }
}

function stopWatching(refresh = true) {
  if (!watching) return;
  watching = null;
  closeFrames();
  $('preview-title').textContent = `Your ${data.noun}`;
  $('preview-tools').hidden = false;
  $('watch').hidden = true;
  if (refresh) refreshPreview();
}

const stepBy = (by) => {
  const at = watching.at + by;
  if (at >= 1 && at <= watching.outcome.steps.length) watch(watching.outcome, at);
};

// Interview

let ticking;
function startClock() {
  clearInterval(ticking);
  if (!state.interview || state.interview.done) return;
  $('timer').hidden = false;
  root.classList.add('is-interview');
  let before = interview.timeLeft(state.interview, data.minutes, Date.now());
  const beat = () => {
    const now = Date.now();
    const left = interview.timeLeft(state.interview, data.minutes, now);
    $('time').textContent = interview.clockFace(left);
    $('pause').textContent = state.interview.since ? 'Pause' : 'Carry on';
    const due = interview.stageByClock(state.interview, data.minutes, total, now);
    if (due > state.opened) {
      state.opened = due;
      drawNav();
      $('clock-news').textContent = `Stage ${due} has arrived.`;
      save();
    }
    const mark = interview.crossed(before, left);
    if (mark !== null) $('clock-news').textContent = mark ? `${mark} minute${mark > 1 ? 's' : ''} left.` : 'Time is up. Nothing locks, so finish your thought.';
    before = left;
  };
  beat();
  ticking = setInterval(beat, 1000);
}

function pauseClock(on) {
  if (!state.interview || state.interview.done) return;
  state.interview = on ? interview.pause(state.interview, Date.now()) : interview.resume(state.interview, Date.now());
  save();
  startClock();
}
addEventListener('pagehide', () => state.interview?.since && pauseClock(true));

function finish() {
  if (state.interview && !state.interview.done) {
    state.interview = { ...interview.pause(state.interview, Date.now()), done: true };
    clearInterval(ticking);
    $('timer').hidden = true;
    root.classList.remove('is-interview');
    holdAnswers(true);
    drawNav();
    save();
  }
  const heading = document.getElementById('ch-review-title');
  heading.focus({ preventScroll: true });
  scrollTo($('review'));
}

function holdAnswers(on) {
  $('answers-wait').hidden = !on;
  $('answers-list').hidden = on;
}

// Starting

async function begin(timed) {
  const button = timed ? $('begin-interview') : $('begin');
  button.setAttribute('aria-disabled', 'true');
  try {
    await Promise.all([loadParser(), loadRuntime(data)]);
  } catch {
    button.removeAttribute('aria-disabled');
    return tell($('start-notice'), 'The editor did not load. Check your connection and press the button again.');
  }
  if (timed) {
    state.interview = interview.startInterview(Date.now());
    state.opened = 1;
    state.view = 1;
  }
  // Hidden until the first mode is drawn, so nothing on it jumps.
  await setMode(state.mode ?? (onPhone.matches ? 'blocks' : 'type'));
  if (state.mode === null) await setMode('blocks');
  started = true;
  root.classList.add('is-started');
  $('calm').checked = calmSite();
  if (state.interview && !state.interview.done) {
    state.interview = interview.resume(state.interview, Date.now());
    holdAnswers(true);
    startClock();
  }
  showStage(state.view, true);
}

function reset() {
  if (!confirm('Delete your code, your runs and your place in this challenge, and start again?')) return;
  stopWatching(false);
  closeFrames();
  clearInterval(ticking);
  store.reset();
  store.save();
  location.reload();
}

function syncLevel() {
  window.CasebookTone?.syncUI();
  for (const el of $$('rubric')) el.open = el.dataset.rubric === level();
}

async function copyPrompt() {
  const text = reviewPrompt({
    title, review: data.review, level: level(), stage: state.opened, files: started ? currentFiles() : { ...data.starter, ...state.files },
    starter: data.starter, outcomes: last?.outcomes ?? [], tests: data.tests,
  });
  try {
    await navigator.clipboard.writeText(text);
    $('copy-status').textContent = 'Copied. Paste it into your AI tool.';
  } catch {
    $('prompt').hidden = false;
    const box = $('prompt').querySelector('textarea');
    box.value = text;
    box.select();
    $('copy-status').textContent = 'This browser would not copy it, so here it is to copy by hand.';
  }
}

// Your runs

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const MARK = { added: ['ins', '+ '], removed: ['del', '\u2212 '], same: ['span', '  '] };

function drawReplay() {
  const { runs } = state;
  $('replay').hidden = !runs.length;
  if (!runs.length || !$('replay').open) return;
  $('replay-summary').textContent = replaySummary(runs, data.tests);
  $('replay-pick').max = runs.length;
  $('replay-pick').value = runs.length;
  showRun(runs.length - 1);
}

function changes(name, before, after) {
  const diff = lineDiff(before, after);
  const shown = diff.map((_, i) => diff.slice(Math.max(0, i - 1), i + 2).some((l) => l.kind !== 'same'));
  const pre = make('pre', { className: 'ch-replay__diff', tabIndex: 0 });
  pre.setAttribute('role', 'region');
  pre.setAttribute('aria-label', `Changes to ${name}`);
  let gap = false;
  diff.forEach((line, i) => {
    if (!shown[i]) { gap = true; return; }
    if (gap) pre.append(make('span', { textContent: '  \u2026' }));
    gap = false;
    const [tag, mark] = MARK[line.kind];
    pre.append(make(tag, { textContent: mark + line.text }));
  });
  if (gap) pre.append(make('span', { textContent: '  \u2026' }));
  const count = (kind) => diff.filter((l) => l.kind === kind).length;
  return [make('p', { className: 'ch-replay__file' }, make('strong', { textContent: name }), `: ${plural(count('added'), 'line')} added, ${count('removed')} taken out`), pre];
}

function showRun(i) {
  const { runs } = state;
  const run = runs[i];
  const tests = data.tests.filter((t) => t.stage <= run.stage);
  const failed = tests.filter((t) => !run.passed.includes(t.id));
  $('replay-pick').setAttribute('aria-valuetext', `Run ${i + 1} of ${runs.length}`);
  $('replay-run').textContent = `Run ${i + 1} of ${runs.length}, stage ${run.stage}, ${plural(Math.round((run.at - runs[0].at) / 60_000), 'minute')} in: ${tests.length - failed.length} of ${tests.length} tests passed.`;
  const before = { ...data.starter, ...(i ? runs[i - 1].files : {}) };
  const after = { ...data.starter, ...run.files };
  const shown = Object.keys({ ...before, ...after }).filter((n) => before[n] !== after[n]).flatMap((n) => changes(n, before[n] ?? '', after[n] ?? ''));
  $('replay-changes').replaceChildren(
    ...(failed.length ? [make('p', { textContent: 'Failed:' }), make('ul', {}, ...failed.map((t) => make('li', { textContent: t.name })))] : []),
    make('p', { textContent: shown.length ? (i ? `Changes since run ${i}:` : 'Changes from the starter code:') : `The same code as ${i ? `run ${i}` : 'the starter'}.` }),
    ...shown,
  );
}

function deleteRuns() {
  if (!confirm('Delete the record of your runs? Your code stays as it is.')) return;
  state.runs = [];
  save();
  document.getElementById('ch-review-title').focus();
  drawReplay();
}

// Demo

let demo = null;
async function openDemo() {
  demo?.close();
  const code = await loadRuntime(data);
  return new Promise((done) => {
    demo = openFrame($('demo'), demoParts, {
      title: `The finished ${data.noun}`, runtime: code.preview, net: code.net, agent: code.agent, tape: data.tape, config: { reduced: calmSite() },
      onMessage: (message) => message.type === 'ready' && done(),
    });
  });
}
let played = false;
async function playDemo() {
  const button = $('demo-play');
  button.setAttribute('aria-disabled', 'true');
  if (played) await openDemo();
  played = true;
  demo.go();
  $('demo-status').textContent = `Playing. It takes about ${data.demoSeconds} seconds.`;
  await pause(data.demoSeconds * 1000);
  button.removeAttribute('aria-disabled');
  button.textContent = 'Play it again';
  $('demo-status').textContent = '';
}

const press = (el, fn) => el.addEventListener('click', () => { if (el.getAttribute('aria-disabled') !== 'true') fn(); });

function wire() {
  if ($('demo-play')) press($('demo-play'), playDemo);
  press($('begin'), () => begin(false));
  press($('begin-interview'), () => begin(true));
  press($('run'), run);
  press($('reset'), reset);
  press($('copy'), copyPrompt);
  press($('pause'), () => pauseClock(Boolean(state.interview.since)));
  press($('end'), finish);
  press($('show-answers'), () => holdAnswers(false));
  press($('replay-delete'), deleteRuns);
  $('replay').addEventListener('toggle', drawReplay);
  $('replay-pick').addEventListener('input', () => showRun(Number($('replay-pick').value) - 1));
  press($('watch-back'), () => stepBy(-1));
  press($('watch-next'), () => stepBy(1));
  press($('watch-play'), () => watch(watching.outcome));
  press($('watch-stop'), () => stopWatching());
  for (const button of $$('mode')) press(button, () => setMode(button.dataset.mode));
  for (const hint of $$('hint')) {
    hint.addEventListener('toggle', () => {
      if (!hint.open) return;
      const { stage } = hint.closest('[data-stage]').dataset;
      state.hints[stage] = Math.max(state.hints[stage] ?? 0, Number(hint.dataset.hint));
      if (started) save();
    });
  }
  $('calm').addEventListener('change', refreshPreview);
  if (data.dark) {
    $('dark').addEventListener('change', refreshPreview);
    for (const button of $$('reader')) press(button, () => live[0]?.send('reader', { move: Number(button.dataset.reader) }));
  }
  $('compare').addEventListener('change', () => {
    $('compare-tools').hidden = !$('compare').checked;
    refreshPreview();
  });
  $('difference').addEventListener('change', () => $('preview').classList.toggle('is-difference', $('difference').checked));
  $('slide').addEventListener('input', () => $('preview').style.setProperty('--cut', `${$('slide').value}%`));

  root.addEventListener('click', (e) => {
    const button = e.target.closest('.case-tone__btn[data-tone]');
    if (button) window.CasebookTone?.setTone(button.dataset.tone);
  });
  document.addEventListener('casebook-tone-change', syncLevel);
  document.addEventListener('keydown', (e) => {
    if (!started || e.defaultPrevented) return;
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      run();
    }
    if (e.key === 'F6') {
      e.preventDefault();
      const panels = $$('panel');
      const at = panels.findIndex((p) => p.contains(document.activeElement));
      panels[(at + (e.shiftKey ? -1 : 1) + panels.length) % panels.length].focus();
    }
  });
}

function welcomeBack() {
  drawReplay();
  if (unfinished) {
    state.running = false;
    tell($('start-notice'), 'Last time, this page closed while your code was still running, so nothing has been run now. Your code is safe. Look at the last thing you changed before you press Run.');
  }
  if (state.mode) $('begin').textContent = `Carry on from stage ${state.view}`;
  if (state.interview && !state.interview.done) {
    $('begin').textContent = 'Carry on with the interview';
    $('begin-interview').hidden = true;
  }
}

document.addEventListener('DOMContentLoaded', () => {
  syncLevel();
  wire();
  welcomeBack();
  openDemo().catch(() => { $('demo-status').textContent = `The finished ${data.noun} did not load.`; });
});
