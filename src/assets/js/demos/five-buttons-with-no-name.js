import { wireToggleDemo } from './_demo-utils.js';
import { btn, status } from './kit/kit.js';

const SVG = (paths) => `<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${paths}</svg>`;
const ICONS = {
  person: '<circle cx="9" cy="6" r="3"></circle><path d="M3 16c0-3.3 2.7-5 6-5s6 1.7 6 5"></path>',
  flag: '<path d="M4 16V2M4 3h9l-2 3 2 3H4"></path>',
  eye: '<path d="M1 9s3-5 8-5 8 5 8 5-3 5-8 5-8-5-8-5z"></path><circle cx="9" cy="9" r="2"></circle>',
  link: '<path d="M7.5 10.5a3 3 0 0 0 4.2 0l2.6-2.6a3 3 0 0 0-4.2-4.2L9 4.8M10.5 7.5a3 3 0 0 0-4.2 0L3.7 10.1a3 3 0 0 0 4.2 4.2L9 13.2"></path>',
  box: '<rect x="2" y="3" width="14" height="4"></rect><path d="M3 7v8h12V7M7 10h4"></path>',
};

// ends: pressing it takes the issue off the board, so the task cannot go on.
export const CONTROLS = [
  { id: 'assign', role: 'button', name: 'Assign to me', icon: 'person' },
  { id: 'urgent', role: 'button', name: 'Mark as urgent', icon: 'flag' },
  { id: 'watch', role: 'button', name: 'Watch', icon: 'eye' },
  { id: 'link', role: 'button', name: 'Copy link', icon: 'link' },
  { id: 'archive', role: 'button', name: 'Archive issue', icon: 'box', ends: true },
  { id: 'done', role: 'button', name: 'Move to Done' },
  { id: 'comment', role: 'textbox', name: 'Add a comment' },
  { id: 'post', role: 'button', name: 'Post comment' },
];
const BY_ID = Object.fromEntries(CONTROLS.map((c) => [c.id, c]));

export const TASKS = [
  { ask: 'Assign issue 101 to me', steps: ['assign'] },
  { ask: 'Move issue 102 to Done', steps: ['done'] },
  { ask: 'Watch issue 103', steps: ['watch'] },
  { ask: 'Copy the link to issue 104', steps: ['link'] },
  { ask: 'Mark issue 105 as urgent', steps: ['urgent'] },
  { ask: 'Comment "Fixed in 2.4" on issue 106', steps: ['comment', 'post'] },
  { ask: 'Assign issue 107 to me and move it to Done', steps: ['assign', 'done'] },
  { ask: 'Mark issue 108 as urgent and watch it', steps: ['urgent', 'watch'] },
  { ask: 'Comment on issue 109, then assign it to me', steps: ['comment', 'post', 'assign'] },
  { ask: 'Close issue 110 with a comment', steps: ['comment', 'post', 'done'] },
  { ask: 'Watch issue 111 and copy its link', steps: ['watch', 'link'] },
  { ask: 'Assign issue 112 to me and mark it urgent', steps: ['assign', 'urgent'] },
];

// The tree a mode produces, for tests; the page reads its own from the DOM.
export function treeFor(mode) {
  const fixed = mode === 'fixed';
  return CONTROLS.map((c) => ({ id: c.id, role: c.role, name: fixed || (!c.icon && c.role === 'button') ? c.name : '' }));
}

const clean = (s) => (s || '').replace(/\s+/g, ' ').trim();
function textOf(node) {
  if (node.nodeType === 3) return node.nodeValue;
  if (node.nodeType !== 1 || node.getAttribute('aria-hidden') === 'true' || node.hidden) return '';
  if (node.tagName === 'IMG') return node.getAttribute('alt') || '';
  return [...node.childNodes].map(textOf).join('');
}

// Short accname; labels found by hand, as el.labels is empty when detached in Chromium.
export function accName(el) {
  const root = el.getRootNode?.() ?? el;
  const byId = (id) => [...(root.querySelectorAll?.('[id]') ?? [])].find((n) => n.id === id);
  const by = el.getAttribute('aria-labelledby');
  if (by) return clean(by.split(/\s+/).map((id) => byId(id)?.textContent).join(' '));
  if (clean(el.getAttribute('aria-label'))) return clean(el.getAttribute('aria-label'));
  const labels = [...(root.querySelectorAll?.('label[for]') ?? [])].filter((l) => el.id && l.htmlFor === el.id);
  const wrap = el.closest?.('label');
  if (labels.length || wrap) return clean([...labels, ...(wrap ? [wrap] : [])].map((l) => l.textContent).join(' '));
  if (el.tagName === 'BUTTON' && clean(textOf(el))) return clean(textOf(el));
  return clean(el.getAttribute('title') || el.getAttribute('placeholder'));
}

export function readTree(container) {
  return [...container.querySelectorAll('[data-ctl]')].map((el) => ({ id: el.dataset.ctl, role: el.tagName === 'TEXTAREA' ? 'textbox' : 'button', name: accName(el) }));
}

export function snapshot(container) {
  return [...container.querySelectorAll('[data-ctl], [data-caption]')].map((el) => {
    if (el.matches('[data-caption]')) return `- ${el.tagName === 'LABEL' ? 'text' : 'paragraph'}: ${clean(el.textContent)}`;
    const name = accName(el);
    return `- ${el.tagName === 'TEXTAREA' ? 'textbox' : 'button'}${name ? ` "${name}"` : ''}`;
  }).join('\n');
}

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function runTasks(tree, seed = 1) {
  const rand = rng(seed);
  const rows = TASKS.map((task) => {
    const log = [];
    let wrong = 0;
    const end = (result) => ({ task, log, wrong, result });
    for (const want of task.steps) {
      const c = BY_ID[want];
      const hit = tree.filter((n) => n.role === c.role && n.name === c.name);
      if (hit.length === 1) { log.push({ id: hit[0].id }); continue; }
      const pool = tree.filter((n) => n.role === c.role && !n.name);
      const order = pool.map((n) => n.id);
      let found = false;
      for (let tries = 0; tries < 2 && pool.length && !found; tries++) {
        const pick = pool.splice(Math.floor(rand() * pool.length), 1)[0];
        log.push({ id: pick.id, guess: order.indexOf(pick.id) + 1, of: order.length });
        if (pick.id === want) found = true;
        else if (BY_ID[pick.id].ends) { wrong++; return end('archived'); }
        else wrong++;
      }
      if (!found) return end('gave up');
    }
    return end('done');
  });
  const count = (r) => rows.filter((x) => x.result === r).length;
  return { rows, done: count('done'), archived: count('archived'), gaveUp: count('gave up'), wrong: rows.reduce((s, r) => s + r.wrong, 0), presses: rows.reduce((s, r) => s + r.log.length, 0) };
}

export function expected(tree) {
  let done = 0;
  let archived = 0;
  for (const task of TASKS) {
    let reach = 1;
    for (const want of task.steps) {
      const c = BY_ID[want];
      const hit = tree.filter((n) => n.role === c.role && n.name === c.name).length === 1;
      const pool = tree.filter((n) => n.role === c.role && !n.name);
      const k = pool.length;
      const e = pool.filter((n) => n.id !== want && BY_ID[n.id].ends).length;
      const has = pool.some((n) => n.id === want);
      let p = 1;
      let a = 0;
      if (!hit && k === 1) p = has ? 1 : 0;
      else if (!hit) {
        const miss = k - e - (has ? 1 : 0);
        p = has ? 1 / k + (miss / k) * (1 / (k - 1)) : 0;
        a = e / k + (miss / k) * (e / (k - 1));
      }
      archived += reach * a;
      reach *= p;
    }
    done += reach;
  }
  return { done, archived };
}

// The page's own markup; read detached, so its bare buttons never reach this page's tree.
export function markupHtml(mode) {
  const fixed = mode === 'fixed';
  const button = (c) => `<button type="button" data-ctl="${c.id}"${c.icon && fixed ? ` aria-label="${c.name}"` : ''}>${c.icon ? SVG(ICONS[c.icon]) : c.name}</button>`;
  const tag = fixed ? 'label' : 'p';
  return `${CONTROLS.filter((c) => c.role === 'button' && c.id !== 'post').map(button).join('')}
    <${tag} data-caption${fixed ? ' for="comment"' : ''}>Add a comment</${tag}>
    <textarea data-ctl="comment"${fixed ? ' id="comment"' : ''}></textarea>${button(BY_ID.post)}`;
}

const face = (c) => `<span class="dk-btn dk-flex dk-items-center">${c.icon ? SVG(ICONS[c.icon]) : c.name}</span>`;
const PICTURE = `
  <div class="dk-flex dk-wrap dk-gap-6">${CONTROLS.filter((c) => c.role === 'button' && c.id !== 'post').map(face).join('')}</div>
  <p class="dk-m-t10 dk-mb-4 dk-fs-13 dk-fw-600">Add a comment</p>
  <div class="dk-border dk-r-6 dk-bg dk-p-14-16">&nbsp;</div>
  <div class="dk-flex dk-mt-8">${face(BY_ID.post)}</div>`;

const stepText = (s) => {
  const c = BY_ID[s.id];
  const verb = c.role === 'textbox' ? 'typed in' : 'pressed';
  return s.guess ? `${verb} unnamed ${c.role} ${s.guess} of ${s.of}, which was ${c.name}` : `${verb} ${c.name}`;
};

function setup(vp, mode, ui) {
  const fixed = mode === 'fixed';
  vp.innerHTML = `
    <p class="dk-m-0 dk-fs-13 dk-lh-15">One issue page from a made-up tracker. Its toolbar has five icon buttons and one text button. ${fixed
      ? 'Each icon button has an aria-label, and the comment box has a label element tied to it by id.'
      : 'The icons are SVGs marked aria-hidden, and nothing else names the buttons. The words above the comment box are a plain paragraph.'}</p>
    <p class="dk-m-t10 dk-fs-12 dk-fw-700">What a person sees, in both versions</p>
    <div class="dk-mt-4 dk-p-10-12 dk-border dk-r-8" aria-hidden="true">${PICTURE}</div>
    <p class="dk-m-t10 dk-fs-12 dk-fw-700">What an agent reading the accessibility tree gets, worked out from this version's markup</p>
    <pre class="dk-m-t4 dk-p-8-10 dk-r-6 dk-bg-surface-2 dk-mono dk-fs-12 dk-pre-wrap dk-break" data-tree></pre>
    <p class="dk-m-t8 dk-fs-13 dk-lh-15">An agent gets 12 tasks, each on its own issue. It finds each control by role and name. With no match it presses an unnamed control of the right role, picked at random, and retries once if that was wrong.</p>
    <div class="dk-mt-8">${btn('Run the 12 tasks', 'data-run', true)}</div>
    <div class="dk-mt-10 dk-fs-13 dk-lh-15" data-out role="status">Press "Run the 12 tasks".</div>
    <ol class="dk-m-t8 dk-p-0 dk-list-none dk-fs-13 dk-lh-15" data-rows></ol>`;
  const $ = (s) => vp.querySelector(s);
  const page = document.createElement('div');
  page.innerHTML = markupHtml(mode);
  $('[data-tree]').textContent = snapshot(page);
  $('[data-run]').addEventListener('click', () => {
    ui.runs[mode] += 1;
    const tree = readTree(page);
    const r = runTasks(tree, ui.runs[mode]);
    const odds = expected(tree);
    const verdict = { done: ['done', 'ok'], 'gave up': ['gave up', 'warn'], archived: ['archived by mistake', 'bad'] };
    $('[data-rows]').innerHTML = r.rows.map((row) => `<li class="dk-p-6-0 dk-border-t dk-break">${row.task.ask}: ${status(...verdict[row.result])}<br><span class="dk-fs-12 dk-muted">${row.log.map(stepText).join('; ')}</span></li>`).join('');
    const head = `${r.done} of ${TASKS.length} tasks done, ${r.wrong} wrong presses, ${r.archived} issues archived by mistake.`;
    $('[data-out]').innerHTML = fixed
      ? `${status(head, 'ok')} Run ${ui.runs[mode]}: ${r.presses} presses, and every one found its control by name, so every run is the same.`
      : `${status(head, 'bad')} Run ${ui.runs[mode]}: the guesses change from run to run. Worked out over every possible guess, ${odds.done.toFixed(1)} of ${TASKS.length} tasks finish on average and ${odds.archived.toFixed(1)} issues get archived. The comment box never cost a press: it is the only textbox, so even a guess finds it.`;
  });
}

export function initDemo(root) {
  const ui = { runs: { broken: 0, fixed: 0 } };
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken', ui),
    renderFixed: (vp) => setup(vp, 'fixed', ui),
  });
}
