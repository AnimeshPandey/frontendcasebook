const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const MONO = 'font-family:var(--casebook-mono,monospace);font-size:12px;';
const TONIGHT = [2, 4];

const SHAPE = {
  date: { type: 'string', format: 'date' },
  time: { type: 'string', pattern: /^\d{2}:\d{2}$/ },
  guests: { type: 'integer', min: 1, max: 12 },
  name: { type: 'string', minLength: 1 },
};

// ponytail: tiny stand-in for z.object(...).safeParse so the demo needs no library
const safeParse = (input) => {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return { success: false, issues: ['Invalid input: expected object'] };
  const issues = [];
  const data = {};
  for (const [key, rule] of Object.entries(SHAPE)) {
    const v = input[key];
    const got = v === null ? 'null' : typeof v;
    if (v === undefined) { issues.push(`Invalid input: expected ${rule.type === 'integer' ? 'number' : rule.type}, received undefined → at ${key}`); continue; }
    if (rule.type === 'integer') {
      if (typeof v !== 'number') { issues.push(`Invalid input: expected number, received ${got} → at ${key}`); continue; }
      if (!Number.isInteger(v)) { issues.push(`Invalid input: expected int, received number → at ${key}`); continue; }
      if (v < rule.min) { issues.push(`Too small: expected number to be >=${rule.min} → at ${key}`); continue; }
      if (v > rule.max) { issues.push(`Too big: expected number to be <=${rule.max} → at ${key}`); continue; }
    } else {
      if (typeof v !== 'string') { issues.push(`Invalid input: expected string, received ${got} → at ${key}`); continue; }
      if (rule.format === 'date' && !(/^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)))) { issues.push(`Invalid ISO date → at ${key}`); continue; }
      if (rule.pattern && !rule.pattern.test(v)) { issues.push(`Invalid string: must match pattern ${rule.pattern} → at ${key}`); continue; }
      if (rule.minLength && v.length < rule.minLength) { issues.push(`Too small: expected string to have >=${rule.minLength} characters → at ${key}`); continue; }
    }
    data[key] = v;
  }
  return issues.length ? { success: false, issues } : { success: true, data };
};

const PRESETS = {
  valid: { label: 'Valid call', args: { date: '2026-12-18', time: '19:30', guests: 4, name: 'Ana Ruiz' } },
  string: { label: 'guests as a string', args: { date: '2026-12-18', time: '19:30', guests: '4', name: 'Ana Ruiz' } },
  vague: { label: '"next Friday", no time', args: { date: 'next Friday', guests: 4, name: 'Ana Ruiz' } },
  extra: { label: 'Invented field', args: { date: '2026-12-18', time: '19:30', guests: 4, name: 'Ana Ruiz', discountPct: 50 } },
  big: { label: '40 guests', args: { date: '2026-12-18', time: '19:30', guests: 40, name: 'Ana Ruiz' } },
};

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const when = (date, time) => `${new Date(`${date}T00:00:00`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })} at ${time}`;

const card = (args) => `<div style="padding:10px 12px;border-radius:8px;background:#fff;border:1px solid #ddd8ce;color:#1f1d1a;font:13px/1.45 system-ui,sans-serif;">
  <div style="font-weight:700;">Confirm booking for ${esc(args.name)}</div>
  <div>Table for ${esc(args.guests)}, ${esc(when(args.date, args.time))}</div>
  <div style="margin-top:4px;color:#4a463f;">Tonight's covers after this: ${esc(TONIGHT.reduce((n, g) => n + g, 0) + args.guests)}</div>
</div>`;

const problems = (args, body) => [
  /Invalid Date|undefined/.test(when(args.date, args.time)) && 'Date or time renders as garbage',
  typeof args.guests !== 'number' && 'Covers total is string-concatenated',
  typeof args.guests === 'number' && args.guests > 12 && 'Booked a table for more than 12',
  Object.keys(body).some((k) => !(k in SHAPE)) && `Unknown field sent to the API: ${Object.keys(body).filter((k) => !(k in SHAPE)).join(', ')}`,
].filter(Boolean);

function trust(args) {
  const body = { ...args };
  const found = problems(args, body);
  return `${card(args)}
    <p style="margin:8px 0 2px;font-size:12px;color:var(--casebook-ink-muted);">Sent to the booking API</p>
    <pre style="margin:0;padding:6px 8px;border-radius:6px;background:var(--casebook-bg);${MONO}white-space:pre-wrap;overflow-wrap:anywhere;">${esc(JSON.stringify(body))}</pre>
    <p style="margin:8px 0 0;font-size:12.5px;color:${found.length ? BAD : OK};">${found.length ? found.map(esc).join('<br>') : 'Nothing wrong this time'}</p>`;
}

function parse(args) {
  const r = safeParse(args);
  if (!r.success) {
    return `<div style="padding:10px 12px;border-radius:8px;background:#fff;border:1px solid #ddd8ce;color:#1f1d1a;font:13px/1.45 system-ui,sans-serif;">Nothing booked. The user sees nothing broken.</div>
      <p style="margin:8px 0 2px;font-size:12px;color:var(--casebook-ink-muted);">Tool result sent back to the model (isError: true)</p>
      <pre style="margin:0;padding:6px 8px;border-radius:6px;background:var(--casebook-bg);${MONO}white-space:pre-wrap;overflow-wrap:anywhere;">${r.issues.map((i) => `✖ ${esc(i)}`).join('\n')}</pre>
      <p style="margin:8px 0 0;font-size:12.5px;color:${OK};">Rejected before the UI or the API saw it. The model can retry.</p>`;
  }
  const dropped = Object.keys(args).filter((k) => !(k in SHAPE));
  return `${card(r.data)}
    <p style="margin:8px 0 2px;font-size:12px;color:var(--casebook-ink-muted);">Sent to the booking API</p>
    <pre style="margin:0;padding:6px 8px;border-radius:6px;background:var(--casebook-bg);${MONO}white-space:pre-wrap;overflow-wrap:anywhere;">${esc(JSON.stringify(r.data))}</pre>
    <p style="margin:8px 0 0;font-size:12.5px;color:${OK};">${dropped.length ? `Parsed. Unknown field stripped: ${esc(dropped.join(', '))}` : 'Parsed and booked'}</p>`;
}

export function initDemo(root) {
  const host = root.querySelector('[data-runner]');
  host.innerHTML = `
    <div style="margin-top:12px;">
      <div style="font-size:12.5px;color:var(--casebook-ink-muted);margin-bottom:6px;">Arguments the model sent with its book_table call</div>
      <div role="group" aria-label="Example tool calls" style="display:flex;flex-wrap:wrap;gap:6px;">
        ${Object.entries(PRESETS).map(([k, p], i) => `<button type="button" data-preset="${k}" aria-pressed="${i === 0}" style="${BTN}">${p.label}</button>`).join('')}
      </div>
      <label style="display:block;margin-top:8px;font-size:12.5px;color:var(--casebook-ink-muted);" for="cbk-tsv-args">Arguments (JSON, editable)</label>
      <textarea id="cbk-tsv-args" data-args rows="4" spellcheck="false" style="box-sizing:border-box;width:100%;margin-top:4px;padding:8px;border-radius:6px;border:1px solid var(--casebook-border);background:var(--casebook-bg);color:var(--casebook-ink);${MONO}"></textarea>
      <button type="button" data-run style="${BTN}margin-top:6px;">Handle the tool call</button>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr));gap:10px;margin-top:10px;">
        <section aria-label="Trusting the arguments" style="padding:10px;border:1px solid var(--casebook-border);border-radius:10px;">
          <div style="${MONO}color:var(--casebook-ink-muted);margin-bottom:6px;">args as Booking</div><div data-trust></div>
        </section>
        <section aria-label="Parsing the arguments" style="padding:10px;border:1px solid var(--casebook-border);border-radius:10px;">
          <div style="${MONO}color:var(--casebook-ink-muted);margin-bottom:6px;">Booking.safeParse(args)</div><div data-parse></div>
        </section>
      </div>
      <p data-status role="status" style="margin:8px 0 0;font-size:12.5px;color:var(--casebook-ink-muted);"></p>
    </div>`;

  const ta = host.querySelector('[data-args]');
  const run = () => {
    let args;
    try { args = JSON.parse(ta.value); } catch (err) {
      host.querySelector('[data-trust]').innerHTML = host.querySelector('[data-parse]').innerHTML = `<p style="margin:0;color:${BAD};font-size:12.5px;">Not valid JSON: ${esc(err.message)}</p>`;
      host.querySelector('[data-status]').textContent = 'The arguments are not valid JSON.';
      return;
    }
    host.querySelector('[data-trust]').innerHTML = trust(args);
    host.querySelector('[data-parse]').innerHTML = parse(args);
    const ok = safeParse(args).success;
    host.querySelector('[data-status]').textContent = ok ? 'Handled. Both sides booked the table.' : 'Handled. The trusting side booked it anyway, the parsing side sent an error back to the model.';
  };
  host.querySelectorAll('[data-preset]').forEach((b) => b.addEventListener('click', () => {
    host.querySelectorAll('[data-preset]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    ta.value = JSON.stringify(PRESETS[b.dataset.preset].args, null, 1);
    run();
  }));
  host.querySelector('[data-run]').addEventListener('click', run);
  ta.value = JSON.stringify(PRESETS.valid.args, null, 1);
  run();
}
