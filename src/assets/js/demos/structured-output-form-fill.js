import { wireToggleDemo } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const WARN = 'color-mix(in srgb, #B7791F 65%, var(--casebook-ink))';
const BTN = 'min-height:40px;padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const EMAIL = 'Hi, order A-1042 came today but two of the mugs arrived broken. Can I get my money back? Thanks, Sam Okoro';
const MODEL = { name: 'Sam Okoro', order: 'A-1042', reason: 'arrived broken', quantity: 'two' };
const REASONS = [['damaged', 'Damaged in transit'], ['wrong-item', 'Wrong item'], ['not-as-described', 'Not as described'], ['other', 'Other']];
const NEAR = { 'arrived broken': 'damaged', broken: 'damaged', smashed: 'damaged' };
const WORDS = { one: 1, two: 2, three: 3, four: 4 };

function validate(raw) {
  const out = {};
  const notes = {};
  out.name = raw.name;
  out.order = /^A-\d{4}$/.test(raw.order) ? raw.order : '';
  if (!out.order) notes.order = `the model said "${raw.order}"`;
  out.reason = REASONS.some(([v]) => v === raw.reason) ? raw.reason : NEAR[raw.reason] ?? '';
  if (out.reason !== raw.reason) notes.reason = `the model said "${raw.reason}"${out.reason ? ', matched to the closest option' : ''}`;
  const q = Number.isInteger(raw.quantity) ? raw.quantity : WORDS[raw.quantity];
  out.quantity = q ?? '';
  if (q !== raw.quantity) notes.quantity = `the model said "${raw.quantity}"${q ? `, read as ${q}` : ''}`;
  out.refund = '';
  notes.refund = 'not in the email, please choose';
  return { out, notes };
}

function setup(vp, mode) {
  const fixed = mode === 'fixed';
  vp.innerHTML = `
    <blockquote style="margin:0;padding:6px 10px;border-inline-start:3px solid var(--casebook-border);font-size:13px;">${EMAIL}</blockquote>
    <button type="button" data-fill style="${BTN}font-weight:600;margin-top:8px;">Fill the return form from the email</button>
    <form data-form novalidate style="display:grid;gap:6px;margin-top:8px;font-size:13px;">
      <label>Name <input name="name" style="width:100%;font:inherit;padding:4px;"></label>
      <label>Order number <input name="order" style="width:100%;font:inherit;padding:4px;"></label>
      <label>Reason <select name="reason" style="width:100%;font:inherit;padding:4px;"><option value="">Choose…</option>${REASONS.map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select></label>
      <label>Quantity <input name="quantity" type="number" min="1" style="width:100%;font:inherit;padding:4px;"></label>
      <label>Refund to <select name="refund" style="width:100%;font:inherit;padding:4px;"><option value="">Choose…</option><option value="card">Original card</option><option value="credit">Store credit</option></select></label>
      ${fixed ? `<button type="submit" style="${BTN}font-weight:600;">Submit return</button>` : ''}
    </form>
    <div data-out role="status" style="margin-top:6px;overflow-wrap:anywhere;font-size:13px;line-height:1.6;color:var(--casebook-ink);"></div>`;
  const $ = (s) => vp.querySelector(s);
  const form = $('[data-form]');
  const sent = () => Object.fromEntries(new FormData(form));
  const mark = (name, text, color) => {
    const el = form.elements[name];
    el.style.outline = `2px solid ${color}`;
    el.closest('label').insertAdjacentHTML('beforeend', `<span data-note style="display:block;font-size:12px;color:${color};">${text}</span>`);
  };

  $('[data-fill]').addEventListener('click', () => {
    form.querySelectorAll('[data-note]').forEach((n) => n.remove());
    if (!fixed) {
      for (const [k, v] of Object.entries(MODEL)) form.elements[k].value = v;
      const got = sent();
      const wrong = Object.entries(MODEL).filter(([k, v]) => String(got[k]) !== String(v)).map(([k]) => k);
      $('[data-out]').innerHTML = `<strong style="color:${BAD};">Auto-submitted:</strong> <code>${JSON.stringify(got)}</code><br>${wrong.length} fields were dropped without a word (${wrong.join(', ')}): "arrived broken" isn't a reason option and "two" isn't a number. Refund method went empty.`;
      return;
    }
    const { out, notes } = validate(MODEL);
    for (const [k, v] of Object.entries(out)) form.elements[k].value = v;
    for (const k of Object.keys(out)) {
      if (notes[k]) mark(k, `Check this: ${notes[k]}.`, out[k] ? WARN : BAD);
      else mark(k, 'Filled from the email.', OK);
    }
    $('[data-out]').innerHTML = `Filled ${Object.values(out).filter(Boolean).length} of 5 fields. <strong>Nothing is sent until you review and press Submit.</strong>`;
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const data = sent();
    const missing = Object.entries(data).filter(([, v]) => !v).map(([k]) => k);
    $('[data-out]').innerHTML = missing.length
      ? `<strong style="color:${WARN};">Still needed:</strong> ${missing.join(', ')}.`
      : `<strong style="color:${OK};">Return submitted:</strong> <code>${JSON.stringify(data)}</code>`;
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
