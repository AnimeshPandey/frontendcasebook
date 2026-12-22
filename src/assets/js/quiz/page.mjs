import { readParams, writeParams, select, arrange, score, reviewSlugs, newSeed, pool, topicOf, SECONDS_PER_QUESTION } from './core.mjs';

const KEY = 'casebook-quiz-v1';
const COMPANION = 'casebook-companion-v1';
const root = document.querySelector('[data-quiz]');
const $ = (sel, el = root) => el.querySelector(sel);
const form = $('[data-quiz-setup]');
const run = $('[data-quiz-run]');
const res = $('[data-quiz-results]');
const hist = $('[data-history]');
const pre = document.documentElement.dataset.pathPrefix || '/';
const MODE = { learn: 'Learn', test: 'Test', timed: 'Timed' };
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

const load = (k) => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch { return {}; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage blocked: the quiz still runs */ } };
const store = load(KEY);
store.seen = store.seen && typeof store.seen === 'object' ? store.seen : {};
store.runs = Array.isArray(store.runs) ? store.runs : [];

let bank;
let cur;
let timer;
let sharedIds = null;

function el(tag, attrs = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'class') n.className = v;
    else n.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat()) if (k != null && k !== false) n.append(k);
  return n;
}

const rich = (text) => String(text).split('`').map((part, i) => (i % 2 ? el('code', {}, part) : part));
const trackLabel = (id) => bank.tracks.find((t) => t.id === id)?.label || id;
const partLabel = (n) => `Part ${n}: ${bank.parts.find((p) => p.n === n)?.name || ''}`;
const topicLabel = (key) => (key.startsWith('track:') ? trackLabel(key.slice(6)) : partLabel(Number(key.slice(5))));
const caseLink = (slug) => el('a', { href: `${pre}${slug}/` }, bank.cases[slug]?.title || slug);
const chapterLink = (num) => el('a', { href: `${pre}book/${bank.chapters[num].slug}/` }, `Chapter ${num}: ${bank.chapters[num].title}`);
const sourcesOf = (q) => (q.source === 'case' ? [caseLink(q.slug)] : [chapterLink(q.chapter), ...q.cases.slice(0, 2).map(caseLink)]);
const topicLink = (t) => el('a', { href: t.key.startsWith('track:') ? `${pre}cases/?track=${t.key.slice(6)}` : `${pre}book/part-${t.key.slice(5).padStart(2, '0')}/` }, t.label);
const joined = (nodes) => nodes.flatMap((n, i) => (i ? [', ', n] : [n]));
const levelText = (q) => (q.bookLevel ? `${cap(q.level)} (book ${q.bookLevel})` : cap(q.level));

function readForm() {
  const fd = new FormData(form);
  return { tracks: fd.getAll('t'), parts: fd.getAll('p').map(Number), level: fd.get('l') || '', n: Number(fd.get('n')), mode: fd.get('m') };
}

function fillForm(f) {
  form.querySelectorAll('input[name=t]').forEach((i) => { i.checked = f.tracks.includes(i.value); });
  form.querySelectorAll('input[name=p]').forEach((i) => { i.checked = f.parts.includes(Number(i.value)); });
  for (const [name, v] of [['l', f.level], ['n', String(f.n)], ['m', f.mode]]) {
    const input = form.querySelector(`input[name=${name}][value="${v}"]`);
    if (input) input.checked = true;
  }
}

function coverText(f) {
  const names = [...f.tracks.map(trackLabel), ...f.parts.map(partLabel)];
  return names.length ? names.join(', ') : 'every track and part';
}

function updatePool() {
  const f = readForm();
  const n = pool(bank, f).length;
  $('[data-picked="t"]').textContent = f.tracks.length ? `${f.tracks.length} picked` : 'all';
  $('[data-picked="p"]').textContent = f.parts.length ? `${f.parts.length} picked` : 'all';
  $('[data-pool]').textContent = !n
    ? 'No questions match. Pick more tracks or parts, or any level.'
    : `${n.toLocaleString()} question${n === 1 ? ' matches' : 's match'}.${n < f.n ? ` The quiz will have ${n}.` : ''}`;
  $('[data-start]').disabled = !n;
}

function showHistory() {
  const ids = new Set(bank.questions.map((q) => q.id));
  const seen = Object.keys(store.seen).filter((id) => ids.has(id)).length;
  hist.hidden = !seen && !store.runs.length;
  $('[data-seen]', hist).textContent = `You have answered ${seen.toLocaleString()} of the ${bank.questions.length.toLocaleString()} questions on this device. New quizzes start with the ones you haven't seen.`;
  $('[data-runs]', hist).replaceChildren(...store.runs.slice(0, 5).map((r) => el('li', {},
    `${r.right} of ${r.total} right, ${MODE[r.mode] || r.mode}, ${new Date(r.at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}. `,
    el('a', { href: `${pre}quiz/${r.query}` }, 'Take it again'))));
}

function setup() {
  const params = readParams(location.search);
  fillForm(params);
  if (params.ids.length) {
    sharedIds = params.ids;
    const note = $('[data-shared]');
    note.hidden = false;
    note.textContent = `This link holds a quiz of ${params.ids.length} questions, ${params.level ? `${cap(params.level)} level` : 'any level'}, in ${MODE[params.mode]} mode. Start it as it is, or change anything below to build a new one.`;
    $('[data-start]').textContent = 'Start this quiz';
  }
  const saved = store.current;
  if (saved && saved.query && saved.i < 20) {
    const btn = $('[data-resume]');
    btn.hidden = false;
    btn.textContent = `Continue your last quiz (question ${saved.i + 1})`;
    btn.addEventListener('click', () => resume(saved));
  }
  form.addEventListener('change', () => {
    if (sharedIds) {
      sharedIds = null;
      $('[data-shared]').hidden = true;
      $('[data-start]').textContent = 'Start the quiz';
    }
    updatePool();
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const f = { ...readForm(), seed: sharedIds ? params.seed || newSeed() : newSeed(), ids: sharedIds || [] };
    start(f, []);
  });
  form.hidden = false;
  updatePool();
  showHistory();
}

function persist() {
  store.current = { query: location.search, picks: cur.picks, i: cur.i, deadline: cur.deadline };
  save(KEY, store);
}

function start(f, picks, i = 0, deadline) {
  const qs = select(bank, f, f.ids.length ? {} : store.seen);
  if (!qs.length) return;
  f.ids = qs.map((q) => q.id);
  history.replaceState(null, '', `?${writeParams(f)}`);
  cur = { f, qs, picks: picks.slice(), i, deadline: f.mode === 'timed' ? deadline || Date.now() + qs.length * SECONDS_PER_QUESTION * 1000 : null };
  persist();
  form.hidden = true;
  hist.hidden = true;
  res.hidden = true;
  run.hidden = false;
  if (cur.deadline) tick();
  if (!run.hidden) show(cur.i);
}

function resume(saved) {
  const f = readParams(saved.query);
  if (!f.ids.length) return;
  start(f, saved.picks || [], saved.i || 0, saved.deadline);
}

function show(i) {
  cur.i = i;
  const q = cur.qs[i];
  const { options, order } = arrange(q, cur.f.seed);
  const learn = cur.f.mode === 'learn';
  const id = `quiz-q-${i}`;
  $('[data-count]').textContent = `Question ${i + 1} of ${cur.qs.length}`;
  const why = el('p', { class: 'book-q__why', role: 'status' });
  const buttons = options.map((o, k) => el('button', { type: 'button', class: 'book-q__opt', 'aria-pressed': learn ? null : 'false', 'data-k': k }, rich(o)));
  const group = el('div', { class: 'book-q quiz-q', role: 'group', 'aria-labelledby': id },
    el('p', { class: 'quiz-q__meta' }, `${topicLabel(topicOf(q))} · ${levelText(q)}`),
    el('p', { class: 'book-q__prompt', id }, rich(q.prompt)),
    buttons, why);
  $('[data-q]').replaceChildren(group);
  const next = $('[data-next]');
  next.textContent = i + 1 < cur.qs.length ? 'Next question' : 'See your results';
  next.disabled = cur.picks[i] == null;

  const mark = (k) => {
    buttons.forEach((b, j) => {
      b.setAttribute('aria-disabled', 'true');
      if (order[j] === q.answer) b.classList.add('is-right');
      else if (j === k) b.classList.add('is-wrong');
    });
    why.replaceChildren(order[k] === q.answer ? 'Right. ' : 'Not quite. ', ...rich(q.why), ' Read: ', ...joined(sourcesOf(q)), '.');
  };
  const done = cur.picks[i];
  if (done != null) {
    const k = order.indexOf(done);
    if (learn) mark(k);
    else buttons[k].setAttribute('aria-pressed', 'true');
  }
  group.addEventListener('click', (e) => {
    const b = e.target.closest('.book-q__opt');
    if (!b || (learn && cur.picks[i] != null)) return;
    const k = Number(b.dataset.k);
    cur.picks[i] = order[k];
    if (learn) mark(k);
    else buttons.forEach((x, j) => x.setAttribute('aria-pressed', String(j === k)));
    next.disabled = false;
    persist();
  });
}

function tick() {
  const out = $('[data-timer]');
  const say = $('[data-announce]');
  out.hidden = false;
  clearInterval(timer);
  const draw = () => {
    const left = Math.max(0, Math.round((cur.deadline - Date.now()) / 1000));
    out.textContent = `Time left ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
    if (left === 60) say.textContent = 'One minute left.';
    if (left === 10) say.textContent = 'Ten seconds left.';
    if (!left) finish(true);
  };
  draw();
  timer = setInterval(draw, 1000);
}

function queueReview(slugs) {
  if (!slugs.length) return 0;
  const s = load(COMPANION);
  const queue = Array.isArray(s.reviewQueue) ? s.reviewQueue : [];
  slugs.forEach((slug) => { if (!queue.includes(slug)) queue.push(slug); });
  s.reviewQueue = queue.slice(-200);
  save(COMPANION, s);
  return slugs.length;
}

function finish(timeUp = false) {
  clearInterval(timer);
  $('[data-timer]').hidden = true;
  const idx = cur.qs.map((_, i) => i).filter((i) => timeUp || cur.picks[i] != null);
  if (!idx.length) return backToSetup();
  const qs = idx.map((i) => cur.qs[i]);
  const picks = idx.map((i) => cur.picks[i] ?? null);
  const r = score(qs, picks, topicLabel);
  qs.forEach((q, k) => { store.seen[q.id] = picks[k] === q.answer ? 1 : 0; });
  store.runs.unshift({ at: Date.now(), right: r.right, total: r.total, mode: cur.f.mode, query: location.search });
  store.runs = store.runs.slice(0, 20);
  delete store.current;
  save(KEY, store);
  const queued = queueReview(reviewSlugs(r.missed));

  run.hidden = true;
  res.hidden = false;
  $('[data-score]', res).textContent = `${r.right} of ${r.total} right${timeUp ? ', time ran out' : ''}`;
  $('[data-summary]', res).textContent = `${MODE[cur.f.mode]} mode, ${cur.f.level ? `${cap(cur.f.level)} level` : 'any level'}, from ${coverText(cur.f)}.${idx.length < cur.qs.length ? ` You ended after ${idx.length} of ${cur.qs.length} questions.` : ''}`;
  const review = $('[data-review]', res);
  review.hidden = !queued;
  review.replaceChildren(`${queued} case${queued === 1 ? '' : 's'} behind your misses went into your `, el('a', { href: `${pre}review/` }, 'Review session'), '.');

  const readFor = (missed) => joined([...new Map(missed.flatMap(sourcesOf).map((a) => [a.getAttribute('href'), a])).values()].slice(0, 4));
  $('[data-weak]', res).replaceChildren(...(r.weak.length ? [
    el('h3', { class: 'quiz-results__h' }, 'Topics to work on'),
    el('ul', { class: 'quiz-list' }, r.weak.map((t) => el('li', {}, el('b', {}, topicLink(t)), ` ${t.right} of ${t.total} right. Read: `, ...readFor(t.missed), '.'))),
  ] : []));
  $('[data-topics]', res).replaceChildren(
    el('h3', { class: 'quiz-results__h' }, 'By topic'),
    el('div', { class: 'quiz-table' }, el('table', {},
      el('thead', {}, el('tr', {}, el('th', { scope: 'col' }, 'Topic'), el('th', { scope: 'col' }, 'Right'))),
      el('tbody', {}, r.topics.map((t) => el('tr', {}, el('th', { scope: 'row' }, t.label), el('td', {}, `${t.right} of ${t.total}`)))))));
  $('[data-missed]', res).replaceChildren(...(r.missed.length ? [
    el('h3', { class: 'quiz-results__h' }, 'What you missed'),
    el('ol', { class: 'quiz-list quiz-missed' }, r.missed.map(({ q, picked }) => el('li', {},
      el('p', { class: 'quiz-missed__q' }, rich(q.prompt)),
      el('p', {}, 'Your answer: ', ...(picked == null ? ['not answered'] : rich(q.options[picked]))),
      el('p', {}, 'Right answer: ', ...rich(q.options[q.answer])),
      el('p', { class: 'quiz-note' }, ...rich(q.why), ' Read: ', ...joined(sourcesOf(q)), '.')))),
  ] : [el('p', {}, 'Nothing missed.')]));
  $('[data-share-status]', res).textContent = '';
  $('[data-score]', res).focus();
}

function backToSetup() {
  run.hidden = true;
  form.hidden = false;
  delete store.current;
  save(KEY, store);
  showHistory();
}

$('[data-next]').addEventListener('click', () => {
  if (cur.i + 1 < cur.qs.length) {
    show(cur.i + 1);
    persist();
    $('[data-count]').focus();
  } else finish();
});
$('[data-end]').addEventListener('click', () => finish());
$('[data-share]', res).addEventListener('click', async () => {
  const url = `${location.origin}${location.pathname}?${writeParams(cur.f)}`;
  const status = $('[data-share-status]', res);
  try {
    await navigator.clipboard.writeText(url);
    status.textContent = `Link copied. Whoever opens it gets the same ${cur.qs.length} questions in the same order.`;
  } catch {
    status.replaceChildren('Copy this link: ', el('input', { class: 'quiz-share-input', type: 'text', readonly: true, value: url, 'aria-label': 'Link to this quiz' }));
    status.querySelector('input').select();
  }
});

fetch(`${pre}data/questions.json`)
  .then((r) => (r.ok ? r.json() : Promise.reject(new Error(r.status))))
  .then((data) => { bank = data; setup(); })
  .catch(() => { root.append(el('p', { class: 'quiz-note' }, 'The questions did not load. Every question also sits in its case or at the end of its book chapter.')); });
