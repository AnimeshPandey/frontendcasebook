import { wireToggleDemo } from './_demo-utils.js';
import { btn, status } from './kit/kit.js';

// Model ported from book chapter 58, rich-text-document-model.ts (v3.1.0).
export const MARKS = ['bold', 'code', 'italic'];
const TAGS = { bold: 'b', code: 'code', italic: 'i' };

export function mulberry32(seed) {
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

const sameMarks = (a, b) => a.length === b.length && a.every((m, i) => m === b[i]);
const blockText = (b) => b.runs.map((r) => r.text).join('');
export const docText = (doc) => doc.map(blockText).join('\n');
const docSize = (doc) => docText(doc).length;
export const runCount = (doc) => doc.reduce((n, b) => n + b.runs.length, 0);
export const emptyRuns = (doc) => doc.flatMap((b) => b.runs).filter((r) => !r.text).length;

export function normalize(doc) {
  const out = doc.map((b) => {
    const runs = [];
    for (const r of b.runs) {
      if (!r.text) continue;
      const last = runs.at(-1);
      if (last && sameMarks(last.marks, r.marks)) runs[runs.length - 1] = { text: last.text + r.text, marks: last.marks };
      else runs.push(r);
    }
    return { type: b.type, runs };
  });
  return out.length ? out : [{ type: 'paragraph', runs: [] }];
}

export function checkInvariants(doc) {
  const problems = [];
  if (!doc.length) problems.push('document has no blocks');
  doc.forEach((b, i) =>
    b.runs.forEach((r, k) => {
      if (!r.text) problems.push(`block ${i}: empty text run`);
      if (k > 0 && sameMarks(b.runs[k - 1].marks, r.marks)) problems.push(`block ${i}: adjacent runs share marks`);
      if (r.marks.some((m, j) => !MARKS.includes(m) || (j > 0 && r.marks[j - 1] >= m))) problems.push(`block ${i}: marks not in schema order`);
    }),
  );
  return problems;
}

function cut(runs, at) {
  let acc = 0;
  for (let i = 0; i < runs.length; i++) {
    const r = runs[i];
    if (at <= acc + r.text.length) {
      const k = at - acc;
      return [
        [...runs.slice(0, i), { text: r.text.slice(0, k), marks: r.marks }],
        [{ text: r.text.slice(k), marks: r.marks }, ...runs.slice(i + 1)],
      ];
    }
    acc += r.text.length;
  }
  return [runs, []];
}

function locate(doc, pos) {
  for (let i = 0; i < doc.length; i++) {
    const len = blockText(doc[i]).length;
    if (pos <= len) return [i, pos];
    pos -= len + 1;
  }
  return [doc.length - 1, blockText(doc.at(-1)).length];
}

const toggle = (marks, mark, on) => (on ? [...new Set([...marks, mark])].sort() : marks.filter((m) => m !== mark));

// tidy = false keeps every piece an edit leaves, like a DOM nobody normalizes.
export function applyStep(doc, step, tidy = true) {
  const size = docSize(doc);
  const clamp = (p) => Math.max(0, Math.min(size, p));
  const next = doc.slice();
  if (step.type === 'insert' || step.type === 'split') {
    const [i, off] = locate(doc, clamp(step.pos));
    const [l, r] = cut(doc[i].runs, off);
    if (step.type === 'insert') next[i] = { type: doc[i].type, runs: [...l, { text: step.text, marks: [...step.marks].sort() }, ...r] };
    else next.splice(i, 1, { type: doc[i].type, runs: l }, { type: 'paragraph', runs: r });
  } else {
    const from = clamp(Math.min(step.from, step.to));
    const to = clamp(Math.max(step.from, step.to));
    const [i, a] = locate(doc, from);
    const [j, b] = locate(doc, to);
    if (step.type === 'delete') {
      const [l] = cut(doc[i].runs, a);
      const [, r] = cut(doc[j].runs, b);
      next.splice(i, j - i + 1, { type: doc[i].type, runs: [...l, ...r] });
    } else {
      for (let k = i; k <= j; k++) {
        const start = k === i ? a : 0;
        const end = k === j ? b : blockText(doc[k]).length;
        const [l, rest] = cut(doc[k].runs, start);
        const [mid, r] = cut(rest, end - start);
        next[k] = { type: doc[k].type, runs: [...l, ...mid.map((run) => ({ text: run.text, marks: toggle(run.marks, step.mark, step.on) })), ...r] };
      }
    }
  }
  return tidy ? normalize(next) : next;
}

const LETTERS = 'abcdefgh';

export function randomStep(rng, doc) {
  const size = docSize(doc);
  const pos = rng.int(0, size);
  const kind = rng.int(0, 9);
  if (kind < 4) {
    const text = Array.from({ length: rng.int(1, 3) }, () => LETTERS[rng.int(0, 7)]).join('');
    return { type: 'insert', pos, text, marks: MARKS.filter(() => rng.next() < 0.3) };
  }
  if (kind < 6) return { type: 'delete', from: pos, to: Math.min(size, pos + rng.int(1, 4)) };
  if (kind < 9) return { type: 'mark', from: pos, to: Math.min(size, pos + rng.int(1, 6)), mark: MARKS[rng.int(0, 2)], on: rng.next() < 0.7 };
  return { type: 'split', pos };
}

export const sampleDoc = () => [
  { type: 'heading', runs: [{ text: 'Release notes', marks: [] }] },
  { type: 'paragraph', runs: [{ text: 'Ship the ', marks: [] }, { text: 'editor', marks: ['bold'] }, { text: ' on Friday', marks: [] }] },
  { type: 'paragraph', runs: [{ text: 'Then fix the ', marks: [] }, { text: 'paste', marks: ['code'] }, { text: ' bugs', marks: [] }] },
];

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function toHTML(doc) {
  return doc
    .map((b) => {
      const tag = b.type === 'heading' ? 'h1' : 'p';
      const inner = b.runs.map((r) => r.marks.reduceRight((html, m) => `<${TAGS[m]}>${html}</${TAGS[m]}>`, esc(r.text))).join('');
      return `<${tag}>${inner}</${tag}>`;
    })
    .join('');
}

// What a reader sees: each character with its marks, and each block's type.
export const look = (doc) => JSON.stringify(doc.map((b) => [b.type, b.runs.flatMap((r) => [...r.text].map((c) => c + r.marks.join('+')))]));

export const SESSION = [
  { what: 'selects "tor" and presses Bold, which turns bold off', step: { type: 'mark', from: 26, to: 29, mark: 'bold', on: false } },
  { what: 'presses Bold again', step: { type: 'mark', from: 26, to: 29, mark: 'bold', on: true } },
  { what: 'makes "Friday" italic', step: { type: 'mark', from: 33, to: 39, mark: 'italic', on: true } },
  { what: 'takes the italic off again', step: { type: 'mark', from: 33, to: 39, mark: 'italic', on: false } },
];

export function replaySession(tidy) {
  const saved = sampleDoc();
  const doc = SESSION.reduce((d, s) => applyStep(d, s.step, tidy), saved);
  return {
    looksSame: look(doc) === look(saved),
    sameAsSaved: toHTML(doc) === toHTML(saved),
    html: toHTML(doc),
    savedHTML: toHTML(saved),
    runs: runCount(doc),
    savedRuns: runCount(saved),
    problems: [...new Set(checkInvariants(doc))],
  };
}

// A reference copy gets the same edits and is normalized after each one.
export function randomEdits(tidy, edits = 1000, seed = 58) {
  const rng = mulberry32(seed);
  let note = sampleDoc();
  let ref = sampleDoc();
  let broken = 0;
  let looksSame = 0;
  let htmlDiffers = 0;
  for (let e = 0; e < edits; e++) {
    const step = randomStep(rng, ref);
    note = applyStep(note, step, tidy);
    ref = applyStep(ref, step);
    if (checkInvariants(note).length) broken++;
    if (look(note) === look(ref)) looksSame++;
    if (toHTML(note) !== toHTML(ref)) htmlDiffers++;
  }
  return { edits, broken, looksSame, htmlDiffers, runs: runCount(note), refRuns: runCount(ref), empty: emptyRuns(note), chars: toHTML(note).length, refChars: toHTML(ref).length };
}

const MUTED = 'font-size:12px;color:var(--casebook-ink-muted);';
const BOX = 'margin:4px 0 0;padding:8px 10px;border:1px solid var(--casebook-border);border-radius:8px;overflow-wrap:anywhere;';
const CODE = `${BOX}font-size:12px;white-space:pre-wrap;font-family:var(--casebook-mono, monospace);`;
const n = (x) => x.toLocaleString('en-US');

const rendered = (html) => html.replace(/<h1>(.*?)<\/h1>/g, '<p style="margin:0 0 4px;font-weight:700;">$1</p>').replace(/<p>/g, '<p style="margin:0 0 4px;">');
const source = (html) => esc(html).replace(/&lt;\/(h1|p)&gt;/g, '&lt;/$1&gt;\n').trim();

function sessionReport(fixed) {
  const r = replaySession(fixed);
  const steps = SESSION.map((s) => `<li>Hana ${s.what}.</li>`).join('');
  const verdict = r.sameAsSaved
    ? status('Same as the saved copy: no "Unsaved changes", and history stores nothing.', 'ok')
    : status('Differs from the saved copy: "Unsaved changes" shows, and history stores a new version.', 'bad');
  return `
    <ol style="margin:0;padding-left:20px;${MUTED}">${steps}</ol>
    <p style="margin:10px 0 0;">What Hana sees${r.looksSame ? ', the same as before her edits' : ''}:</p>
    <div style="${BOX}font-weight:400;">${rendered(r.html)}</div>
    <p style="margin:10px 0 0;">Saved copy:</p>
    <pre style="${CODE}">${source(r.savedHTML)}</pre>
    <p style="margin:10px 0 0;">${fixed ? 'Now, drawn from the model:' : 'Now, the HTML as her edits left it:'}</p>
    <pre style="${CODE}">${source(r.html)}</pre>
    <p style="margin:8px 0 0;">${verdict}</p>
    <p style="margin:6px 0 0;${MUTED}">${r.runs} text runs, where the saved copy has ${r.savedRuns}. ${r.problems.length ? `Rules broken: ${r.problems.join('; ')}.` : 'No rule of the model broken.'}</p>`;
}

function randomReport(fixed) {
  const r = randomEdits(fixed);
  const line = `It looks exactly like the reference in ${n(r.looksSame)} of ${n(r.edits)} states, and saves different HTML in ${n(r.htmlDiffers)} of them.`;
  return `
    <p style="margin:0;${MUTED}">A reference copy gets the same ${n(r.edits)} random edits and is normalized after each one.</p>
    <p style="margin:6px 0 0;">${status(line, r.htmlDiffers ? 'bad' : 'ok')}</p>
    <p style="margin:6px 0 0;">${n(r.broken)} of ${n(r.edits)} states break a rule of the model. At the end the note has ${n(r.runs)} text runs, ${n(r.empty)} of them empty, where the reference has ${n(r.refRuns)}, and its HTML is ${n(r.chars)} characters long against ${n(r.refChars)}.</p>`;
}

function setup(vp, mode) {
  const fixed = mode === 'fixed';
  vp.innerHTML = `
    <p style="margin:0;font-size:13px;">Hana opens saved release notes with "editor" in bold. ${fixed
      ? 'This app keeps a document model and normalizes it after every edit, dropping empty runs and merging neighbours with the same marks. It saves HTML drawn from the model.'
      : "This app saves the editor's HTML and compares it with the saved copy. Nothing ever tidies it, so every piece an edit cuts stays, empty ones too."}</p>
    <div style="display:flex;flex-wrap:wrap;gap:8px;" class="dk-mt-8">
      ${btn("Replay Hana's four edits", 'data-run', true)}
      ${btn('Run 1,000 random edits', 'data-random')}
    </div>
    <div data-out role="status" style="margin-top:10px;font-size:13px;line-height:1.5;"></div>`;
  const out = vp.querySelector('[data-out]');
  vp.querySelector('[data-run]').addEventListener('click', () => { out.innerHTML = sessionReport(fixed); });
  vp.querySelector('[data-random]').addEventListener('click', () => { out.innerHTML = randomReport(fixed); });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
