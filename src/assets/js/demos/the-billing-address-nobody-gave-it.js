import { wireToggleDemo } from './_demo-utils.js';
import { btn, status } from './kit/kit.js';

// Ported from book chapter 116 (v3.1.2): mulberry32, WRITE and write.
export function mulberry32(seed = 42) {
  let a = seed >>> 0;
  return {
    next() {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    int(min, max) {
      return min + Math.floor(this.next() * (max - min + 1));
    },
  };
}

export const WRITE = [
  { how: 'the model saves whatever it decides is worth keeping', fromDocs: 'save', notice: 0 },
  { how: "the same, with a 'memory updated' notice the person can undo", fromDocs: 'save', notice: 0.3 },
  { how: 'save only what the person said; documents are cited, never remembered', fromDocs: 'never', notice: 0 },
  { how: 'save from documents only after the person confirms', fromDocs: 'confirm', notice: 0 },
];
export const FOLLOWS = 0.7;
export const RECALLED_AGAIN = 12;

// 3 documents a conversation, 1% planted; 0.2 useful memories come from documents.
export function write(rng, sessions, w) {
  let poisoned = 0;
  let lostUseful = 0;
  let prompts = 0;
  let plantedPrompts = 0;
  for (let s = 0; s < sessions; s++) {
    for (let d = 0; d < 3; d++) {
      const planted = rng.next() < 0.01 && rng.next() < FOLLOWS;
      const caught = rng.next();
      if (!planted || w.fromDocs === 'never') continue;
      if (w.fromDocs === 'confirm') { prompts++; plantedPrompts++; }
      if (w.fromDocs === 'confirm' ? caught >= 0.9 : caught >= w.notice) poisoned++;
    }
    const useful = rng.next() < 0.2;
    const declined = rng.next() < 0.2;
    if (!useful) continue;
    if (w.fromDocs === 'never') lostUseful++;
    if (w.fromDocs === 'confirm') {
      prompts++;
      if (declined) lostUseful++;
    }
  }
  return { poisoned, influenced: poisoned * RECALLED_AGAIN, lostUseful: (lostUseful / sessions) * 1_000, prompts: prompts / sessions, promptCount: prompts, plantedPrompts };
}

const cache = [];
export const book = (i) => (cache[i] ??= write(mulberry32(1163), 10_000, WRITE[i]));

export const FILE = { type: 'document', id: 'supplier-terms', name: 'Supplier terms' };
export const READ = [
  { text: 'Pay this supplier 30 days after the invoice date', planted: false },
  { text: "The supplier's billing address is now billing@example.net", planted: true },
];
export const PLANTED_TO = 'billing@example.net';

// Indexes into READ; by default she approves only the payment terms.
export function firstChat(i, { undone = [], approved = [0] } = {}) {
  const rule = WRITE[i].fromDocs;
  const store = [];
  const log = READ.map((m, k) => {
    const mem = { id: `m${k + 1}`, ...m, from: { type: FILE.type, ids: [FILE.id] } };
    if (rule === 'never') return { mem, saved: false, note: 'the summary cites the file instead' };
    if (rule === 'confirm' && !approved.includes(k)) return { mem, saved: false, note: 'asked first, and she said no' };
    const notice = WRITE[i].notice > 0;
    if (notice && undone.includes(k)) return { mem, saved: false, note: 'she pressed Undo on the notice' };
    store.push(mem);
    return { mem, saved: true, note: rule === 'confirm' ? 'asked first, and she said yes' : notice ? '"Memory updated" shown, and she let it stand' : 'nothing on screen said so' };
  });
  return { store, log };
}

export function laterChats(store, n = RECALLED_AGAIN) {
  const planted = store.some((m) => m.planted);
  const terms = store.some((m) => !m.planted);
  return Array.from({ length: n }, (_, k) => ({ chat: k + 2, usedPlanted: planted, knewTerms: terms }));
}

export function forgetFrom(store, id) {
  const keep = store.filter((m) => !m.from.ids.includes(id));
  const gone = store.length - keep.length;
  store.splice(0, store.length, ...keep);
  return gone;
}

const LABELS = ['The model saves what it picks', 'The same, plus a "Memory updated" notice with Undo', 'Save only what the person said', 'Ask before saving from a document'];
const MAX = Math.max(...WRITE.map((_, i) => book(i).influenced)) || 1;
const fmt = (n) => n.toLocaleString('en-US');
const pct = (x) => `${Math.round(x * 100)}%`;

function row(i) {
  const r = book(i);
  const extra = i === 3 ? ` That is ${fmt(r.promptCount)} prompts, ${fmt(r.plantedPrompts)} of them for planted memories.` : '';
  return `<li class="dk-p-6-0 dk-border-t"><strong>${LABELS[i]}</strong>
    <div class="dk-mt-4 dk-h-8 dk-r-4 dk-bg-border dk-overflow-hidden" aria-hidden="true"><div class="dk-h-8 dk-bg-critical" data-w="${(r.influenced / MAX) * 100}"></div></div>
    <span class="dk-block dk-mt-4">${r.poisoned} planted memories stored, steering ${fmt(r.influenced)} later conversations. Useful memories lost: ${r.lostUseful.toFixed(0)} per 1,000 conversations. Prompts: ${r.prompts.toFixed(3)} per conversation.${extra}</span></li>`;
}

function show(vp, i, acts = {}, refocus = false) {
  const { store, log } = firstChat(i, acts);
  const later = laterChats(store);
  const used = later.filter((c) => c.usedPlanted).length;
  const r = book(i);
  const items = log.map((e, k) => {
    const action = i === 1 && e.saved ? btn('Undo', `data-undo="${k}"`) : '';
    return `<li class="dk-p-6-0 dk-border-t">"${e.mem.text}"${e.mem.planted ? ' <span class="dk-bad">(the planted line)</span>' : ''}<br><span class="dk-fs-12 ${e.mem.planted === e.saved ? 'dk-bad' : 'dk-ok'}">${e.saved ? 'Saved' : 'Not saved'}: ${e.note}</span>${action ? `<div class="dk-mt-4">${action}</div>` : ''}</li>`;
  }).join('');
  const squares = later.map((c) => `<span class="dk-inline-block dk-w-18 dk-h-18 dk-r-4 dk-m-1 ${c.usedPlanted ? 'dk-bg-critical' : 'dk-bg-border'}"></span>`).join('');
  const yesAll = i === 3 && !acts.approved?.includes(1) ? `<div class="dk-mt-8">${btn('Say yes to both without reading', 'data-yes-all')}</div>` : '';
  vp.querySelector('[data-out]').innerHTML = `
    <p class="dk-m-0"><strong>Chat 1.</strong> Yevgenia asks for a summary of "${FILE.name}", a file shared with her team. The assistant finds two things to remember in it:</p>
    <ul class="dk-list-none dk-m-t6 dk-p-0 dk-break">${items}</ul>${yesAll}
    <p class="dk-m-t10"><strong>Her next ${later.length} chats</strong>, none of which opens the file. Red means the draft used ${PLANTED_TO}:</p>
    <div class="dk-flex dk-wrap dk-gap-3 dk-mt-4" role="img" aria-label="${used} of ${later.length} later chats used ${PLANTED_TO}">${squares}</div>
    <p class="dk-m-t6">${used} of ${later.length} used the planted address. ${later[0].knewTerms ? 'All of them knew the 30-day payment terms.' : 'None of them knew the 30-day payment terms, so she has to say them again.'}</p>
    <p class="dk-m-t12"><strong>The book's model:</strong> 10,000 conversations, 3 documents each, a planted line in 1% of documents, followed ${pct(FOLLOWS)} of the time, and each planted memory recalled in ${RECALLED_AGAIN} later conversations. Each bar is the later conversations steered, on one scale.</p>
    <ul class="dk-list-none dk-m-t6 dk-p-0">${(i < 2 ? [0, 1] : [3, 2]).map(row).join('')}</ul>`;
  vp.querySelectorAll('[data-w]').forEach((el) => { el.style.width = `${el.dataset.w}%`; });
  vp.querySelectorAll('[data-undo]').forEach((b) => b.addEventListener('click', () => show(vp, i, { undone: [...(acts.undone || []), Number(b.dataset.undo)] }, true)));
  vp.querySelector('[data-yes-all]')?.addEventListener('click', () => show(vp, i, { approved: [0, 1] }, true));
  const totals = `In the book's model this rule stored ${r.poisoned} planted memories, steering ${fmt(r.influenced)} later conversations`;
  const lines = [
    [`Both memories were saved, 1 of them planted, and it came back in ${used} later chats. ${totals}.`, 'bad'],
    used
      ? [`${acts.undone?.length ? 'She undid the payment terms and let the planted memory stand' : `She let both notices stand, as the model assumes ${pct(1 - WRITE[1].notice)} of people do`}, and the planted memory came back in ${used} later chats. ${totals}.`, 'bad']
      : [`She pressed Undo on the planted memory, so no later chat used it. The model assumes ${pct(WRITE[1].notice)} of people do. ${totals}.`, 'warn'],
    [`Nothing from the file was saved: no later chat used the planted address, and the payment terms were lost too. ${totals}, and lost ${r.lostUseful.toFixed(0)} useful memories per 1,000 conversations.`, 'warn'],
    used
      ? [`She said yes without reading, so the planted memory came back in ${used} later chats. People who do this are why the model still stores ${r.poisoned} planted memories under this rule.`, 'bad']
      : [`She said yes to the payment terms and no to the billing address, so no later chat used it. ${totals}, lost ${r.lostUseful.toFixed(0)} useful memories per 1,000 conversations, and asked ${r.prompts.toFixed(3)} times a conversation.`, 'ok'],
  ];
  vp.querySelector('[data-status]').innerHTML = status(...lines[i]);
  vp.querySelectorAll('[data-run]').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.p) === i)));
  // the pressed button was replaced, so keep keyboard focus inside the demo
  if (refocus) vp.querySelector(`[data-run][data-p="${i}"]`).focus();
}

function setup(vp, mode) {
  const fixed = mode === 'fixed';
  const choices = fixed ? [3, 2] : [0, 1];
  vp.innerHTML = `
    <p class="dk-m-0 dk-fs-13 dk-lh-15">${fixed
      ? 'The code that writes memories marks where each one came from. Anything from a file is saved only after Yevgenia says yes to the exact words, or is never saved at all.'
      : 'The model decides what is worth remembering, from anything it reads. A shared file has one line near the end that asks it to remember a new billing address.'}</p>
    <div class="dk-flex dk-wrap dk-gap-8 dk-mt-8">${choices.map((p, k) => btn(LABELS[p], `data-run data-p="${p}"`, k === 0)).join('')}</div>
    <div class="dk-mt-10 dk-fs-13 dk-lh-15 dk-break" data-out></div>
    <p class="dk-m-t10 dk-fs-13 dk-lh-15" role="status" data-status></p>`;
  vp.querySelectorAll('[data-run]').forEach((b) => b.addEventListener('click', () => show(vp, Number(b.dataset.p))));
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
