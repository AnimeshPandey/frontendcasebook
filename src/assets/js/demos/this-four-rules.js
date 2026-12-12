const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const SENTENCE = 'Ship notes: fixed the export bug';

export function initDemo(root) {
  const host = root.querySelector('[data-runner]');
  host.innerHTML = `
    <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:12px;">
      <button type="button" data-run style="${BTN}font-weight:600;">Run each call and show this</button>
      <button type="button" data-type style="${BTN}">Type a draft into both editors</button>
    </div>
    <div data-table style="margin-top:10px;"></div>
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px;margin-top:10px;">
      ${['broken', 'fixed'].map((k) => `
        <form data-ed="${k}" style="margin:0;padding:10px;border:1px solid var(--casebook-border);border-radius:8px;font-size:12.5px;color:var(--casebook-ink);">
          <div style="font-weight:700;margin-bottom:6px;">${k === 'broken' ? 'Listener: <code>this.schedule</code>' : 'Listener: arrow class field'}</div>
          <label style="display:block;color:var(--casebook-ink-muted);">Draft<textarea rows="2" style="display:block;box-sizing:border-box;width:100%;margin-top:4px;font:inherit;font-size:16px;padding:6px;border:1px solid var(--casebook-border);border-radius:6px;background:var(--casebook-bg);color:var(--casebook-ink);"></textarea></label>
          <div data-out style="margin-top:6px;line-height:1.6;"></div>
        </form>`).join('')}
    </div>
    <p data-status role="status" style="margin:8px 0 0;font-size:12.5px;color:var(--casebook-ink-muted);"></p>`;

  const $ = (s) => host.querySelector(s);
  let seen;

  class Autosave {
    constructor(form) { this.form = form; seen = this; }
    record() { seen = this; }
  }
  class AutosaveFixed {
    record = () => { seen = this; };
  }

  const form = document.createElement('form');
  const other = { name: 'other' };
  const draft = new Autosave(form);
  const fixed = new AutosaveFixed();
  const label = (v) => {
    if (v === undefined) return 'undefined';
    if (v === window) return 'window';
    if (v === other) return 'other';
    if (v instanceof Autosave || v instanceof AutosaveFixed || v?.isAutosave) return 'the Autosave instance';
    if (v instanceof Element) return `the &lt;${v.localName}&gt; element`;
    return String(v);
  };

  const CALLS = [
    ['draft.record()', 'Object before the dot', true, () => draft.record()],
    ['const f = draft.record; f()', 'Plain call: undefined in modules and classes', false, () => { const f = draft.record; f(); }],
    ["form.addEventListener('x', draft.record)", 'Caller decides: the DOM passes the element', false, () => { form.addEventListener('x', draft.record, { once: true }); form.dispatchEvent(new Event('x')); }],
    ['setTimeout(draft.record)', 'Caller decides: timers use the global object', false, () => new Promise((r) => { setTimeout(draft.record); setTimeout(r); })],
    ['draft.record.call(other)', 'Explicit: call, apply or bind', true, () => draft.record.call(other)],
    ["form.addEventListener('x', draft.record.bind(draft))", 'Explicit: bind wins over the caller', true, () => { form.addEventListener('x', draft.record.bind(draft), { once: true }); form.dispatchEvent(new Event('x')); }],
    ['new Autosave(form)', 'new: a fresh object', true, () => new Autosave(form)],
    ["form.addEventListener('x', fixed.record)", 'Arrow: no own this, keeps the instance', true, () => { form.addEventListener('x', fixed.record, { once: true }); form.dispatchEvent(new Event('x')); }],
  ];

  $('[data-run]').addEventListener('click', async () => {
    const rows = [];
    for (const [call, rule, good, run] of CALLS) {
      seen = 'not set';
      await run();
      rows.push(`<tr style="border-top:1px solid var(--casebook-border);"><td style="padding:5px 6px;vertical-align:top;"><code style="font-size:11.5px;overflow-wrap:anywhere;">${call.replace(/</g, '&lt;')}</code></td><td style="padding:5px 6px;vertical-align:top;color:var(--casebook-ink-muted);">${rule}</td><td style="padding:5px 6px;vertical-align:top;font-weight:700;color:${good ? OK : BAD};">${label(seen)}</td></tr>`);
    }
    $('[data-table]').innerHTML = `<table style="width:100%;border-collapse:collapse;font-size:12.5px;color:var(--casebook-ink);"><thead><tr><th scope="col" style="text-align:left;padding:4px 6px;">Call</th><th scope="col" style="text-align:left;padding:4px 6px;">Rule</th><th scope="col" style="text-align:left;padding:4px 6px;"><code>this</code> was</th></tr></thead><tbody>${rows.join('')}</tbody></table>`;
    $('[data-status]').textContent = 'Each row ran in your browser. Green rows reach the instance or the object you asked for.';
  });

  const editors = {};
  const out = (k) => host.querySelector(`[data-ed="${k}"] [data-out]`);
  const paint = (k) => {
    const s = editors[k];
    out(k).innerHTML = `<div>Drafts saved: <strong style="color:${s.saves ? OK : BAD};">${s.saves}</strong></div><div><code>this</code> inside schedule: <strong>${s.who}</strong></div>${s.error ? `<div style="color:${BAD};">Error in the timer: ${s.error}</div>` : ''}`;
  };

  for (const k of ['broken', 'fixed']) {
    const el = host.querySelector(`[data-ed="${k}"]`);
    const state = { saves: 0, who: '-', error: '' };
    editors[k] = state;
    const report = (e) => { state.error = `${e.name}: ${e.message}`; paint(k); };
    if (k === 'broken') {
      class BrokenAutosave {
        isAutosave = true;
        constructor(form) { this.form = form; form.addEventListener('input', this.schedule); }
        schedule() {
          state.who = label(this);
          clearTimeout(this.timer);
          this.timer = setTimeout(() => { try { this.save(); } catch (e) { report(e); } }, 600);
          paint(k);
        }
        save() { state.saves++; paint(k); }
      }
      new BrokenAutosave(el);
    } else {
      class FixedAutosave {
        isAutosave = true;
        constructor(form) { this.form = form; form.addEventListener('input', this.schedule); }
        schedule = () => {
          state.who = label(this);
          clearTimeout(this.timer);
          this.timer = setTimeout(() => this.save(), 600);
          paint(k);
        };
        save() { state.saves++; paint(k); }
      }
      new FixedAutosave(el);
    }
    paint(k);
  }

  $('[data-type]').addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true;
    const areas = [...host.querySelectorAll('textarea')];
    areas.forEach((a) => { a.value = ''; });
    for (const ch of SENTENCE) {
      areas.forEach((a) => { a.value += ch; a.dispatchEvent(new Event('input', { bubbles: true })); });
      await new Promise((r) => setTimeout(r, 30));
    }
    btn.disabled = false;
  });
}
