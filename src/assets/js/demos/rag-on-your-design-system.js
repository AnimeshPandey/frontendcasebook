import { wireToggleDemo } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'min-height:40px;padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const QUESTION = 'How do I make a delete button?';
const DOCS = [
  { id: 'button-v1', version: 1, title: 'Button (v1, removed)', text: 'For a delete button, use the Button with variant="danger". Button variants: default, primary, danger.' },
  { id: 'button-v2', version: 2, title: 'Button', text: 'Use tone="critical" for destructive actions such as delete. Props: tone (neutral, primary, critical), size (sm, md), loading.' },
  { id: 'confirm-v2', version: 2, title: 'ConfirmDialog', text: 'A destructive action such as delete must open ConfirmDialog, with the item name in the title.' },
  { id: 'icon-v2', version: 2, title: 'IconButton', text: 'Icon-only buttons need a label prop. It becomes the accessible name.' },
  { id: 'toast-v2', version: 2, title: 'Toast', text: 'After a delete, show a Toast with an Undo action for 8 seconds.' },
  { id: 'tokens-v2', version: 2, title: 'Colour tokens', text: 'color.critical.bg and color.critical.text are for destructive states only.' },
];
const BUTTON_PROPS = ['tone', 'size', 'loading', 'onClick', 'children'];
const STOP = new Set(['how', 'do', 'i', 'a', 'an', 'the', 'make', 'for', 'to', 'is', 'use', 'with', 'such', 'as', 'of']);
const words = (s) => s.toLowerCase().match(/[a-z]+/g).map((w) => w.replace(/s$/, '')).filter((w) => !STOP.has(w));

// ponytail: keyword-overlap scoring; real systems use embeddings plus BM25
function retrieve(docs, query, k) {
  const q = words(query);
  return docs
    .map((d) => ({ ...d, score: words(`${d.title} ${d.text}`).filter((w) => q.includes(w)).length }))
    .sort((a, b) => b.score - a.score)
    .slice(0, k);
}

function answerFrom(chunks) {
  const prop = chunks[0].text.match(/(\w+)="(\w+)"/);
  const code = `<Button ${prop[1]}="${prop[2]}" onClick={confirmDelete}>Delete</Button>`;
  const extra = chunks.some((c) => c.id === 'confirm-v2') ? ' and open a ConfirmDialog first' : '';
  return { code, prop: prop[1], extra };
}

function setup(vp, mode) {
  const fixed = mode === 'fixed';
  vp.innerHTML = `
    <p style="margin:0;font-size:13px;">A docs assistant answers questions about your design system. Its index holds the current v2 docs and the old v1 pages.</p>
    <button type="button" data-ask style="${BTN}font-weight:600;margin-top:8px;">Ask: "${QUESTION}"</button>
    <ol data-chunks style="margin:8px 0 0;padding-inline-start:20px;font-size:12px;line-height:1.5;"></ol>
    <div data-out role="status" style="margin-top:6px;font-size:13px;line-height:1.6;color:var(--casebook-ink);overflow-wrap:anywhere;"></div>`;
  const $ = (s) => vp.querySelector(s);

  $('[data-ask]').addEventListener('click', () => {
    const pool = fixed ? DOCS.filter((d) => d.version === 2) : DOCS;
    const chunks = retrieve(pool, QUESTION, fixed ? 2 : 1);
    $('[data-chunks]').innerHTML = chunks.map((c) => `<li><strong>${c.title}</strong> (score ${c.score}): ${c.text.replace(/</g, '&lt;')}</li>`).join('');
    const { code, prop, extra } = answerFrom(chunks);
    const valid = BUTTON_PROPS.includes(prop);
    const escCode = code.replace(/</g, '&lt;');
    $('[data-out]').innerHTML = fixed
      ? `Answer: use <code>${escCode}</code>${extra}. Sources: ${chunks.map((c) => c.title).join(', ')}.<br><strong style="color:${OK};">Props check passed:</strong> <code>${prop}</code> is a prop of Button in v2.`
      : `Answer: use <code>${escCode}</code>.<br><strong style="color:${valid ? OK : BAD};">Props check failed:</strong> <code>${prop}</code> isn't a prop of Button in v2. The top match was the removed v1 page, and the answer gave no source to check.`;
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
