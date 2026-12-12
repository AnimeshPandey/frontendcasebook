const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const MONO = 'font-family:var(--casebook-mono,monospace);font-size:12px;';

class Money {
  constructor(cents) { this.cents = cents; }
  format() { return `$${(this.cents / 100).toLocaleString('en-US', { minimumFractionDigits: 2 })}`; }
}

const makeReport = () => {
  const r = {
    createdAt: new Date('2026-12-12T09:30:00Z'),
    tags: new Set(['q4', 'eu']),
    totals: new Map([['eu', 1250], ['us', 980]]),
    total: new Money(129900),
    note: undefined,
    ratio: NaN,
    onDone: () => {},
  };
  r.self = r;
  return r;
};

const FIELDS = [
  ['createdAt', 'Date', (v) => (v instanceof Date ? ['Date', true] : [typeof v === 'string' ? `string "${v}"` : String(v), false])],
  ['tags', 'Set', (v) => (v instanceof Set ? [`Set(${v.size})`, true] : [JSON.stringify(v), false])],
  ['totals', 'Map', (v) => (v instanceof Map ? [`Map(${v.size})`, true] : [JSON.stringify(v), false])],
  ['total', 'class Money', (v) => (typeof v?.format === 'function' ? ['Money, format() works', true] : ['plain object, no format()', false])],
  ['note', 'undefined', null],
  ['ratio', 'NaN', (v) => (Number.isNaN(v) ? ['NaN', true] : [String(v), false])],
  ['self', 'a cycle', (v, whole) => (v === whole ? ['cycle kept', true] : [String(v), false])],
  ['onDone', 'function', null],
];

const viaChannel = (value) => new Promise((resolve) => {
  const { port1, port2 } = new MessageChannel();
  port2.onmessage = (e) => { port1.close(); port2.close(); resolve({ value: e.data }); };
  try { port1.postMessage(value); } catch (err) { port1.close(); port2.close(); resolve({ error: err }); }
});
const viaJson = (value) => { try { return { value: JSON.parse(JSON.stringify(value)) }; } catch (err) { return { error: err }; } };

const judge = ([key, , fn], res) => {
  if (res.error) return [res.error.name === 'DataCloneError' ? 'DataCloneError, the function could not be cloned' : `${res.error.name}: ${res.error.message.split('\n')[0].slice(0, 70)}`, false];
  const obj = res.value;
  if (key === 'note') return 'note' in obj ? ['kept, undefined', true] : ['key dropped', false];
  if (key === 'onDone') return 'onDone' in obj ? ['function kept', true] : ['key dropped silently', false];
  return fn(obj[key], obj);
};

const toMessage = (r) => ({ createdAt: r.createdAt, tags: r.tags, totals: r.totals, totalCents: r.total.cents });
const fromMessage = (d) => ({ ...d, total: new Money(d.totalCents) });

export function initDemo(root) {
  const host = root.querySelector('[data-runner]');
  host.innerHTML = `
    <div style="margin-top:12px;">
      <button type="button" data-run style="${BTN}">Send each field both ways</button>
      <div style="max-width:100%;overflow-x:auto;margin-top:10px;">
        <table style="border-collapse:collapse;width:100%;font-size:12.5px;color:var(--casebook-ink);">
          <caption style="text-align:left;font-weight:700;padding-bottom:6px;">What arrives on the other side</caption>
          <thead><tr><th scope="col" style="text-align:left;padding:5px 6px;border-bottom:1px solid var(--casebook-border);">Field</th><th scope="col" style="text-align:left;padding:5px 6px;border-bottom:1px solid var(--casebook-border);">JSON round trip</th><th scope="col" style="text-align:left;padding:5px 6px;border-bottom:1px solid var(--casebook-border);">postMessage (structured clone)</th></tr></thead>
          <tbody data-rows></tbody>
        </table>
      </div>
      <div data-whole style="margin-top:12px;font-size:12.5px;"></div>
      <div style="margin-top:12px;padding:10px;border:1px solid var(--casebook-border);border-radius:8px;">
        <button type="button" data-buf style="${BTN}">Copy vs transfer a 32 MB buffer</button>
        <div data-bufout style="margin-top:6px;font-size:12.5px;color:var(--casebook-ink);"></div>
      </div>
      <p data-status role="status" style="margin:8px 0 0;font-size:12.5px;color:var(--casebook-ink-muted);"></p>
    </div>`;

  const cell = ([text, ok]) => `<td style="padding:5px 6px;border-bottom:1px solid var(--casebook-border);overflow-wrap:anywhere;${MONO}color:${ok ? OK : BAD};">${ok ? '✓' : '✗'} ${text.replace(/</g, '&lt;')}</td>`;

  const run = async () => {
    const rows = [];
    for (const f of FIELDS) {
      const [key, label] = f;
      const src = makeReport();
      const value = key === 'self' ? { self: src.self } : { [key]: src[key] };
      if (key === 'self') value.self = value;
      const json = judge(f, viaJson(value));
      const clone = judge(f, await viaChannel(value));
      rows.push(`<tr><th scope="row" style="text-align:left;padding:5px 6px;border-bottom:1px solid var(--casebook-border);font-weight:600;">${key} <span style="font-weight:400;color:var(--casebook-ink-muted);">(${label})</span></th>${cell(json)}${cell(clone)}</tr>`);
    }
    host.querySelector('[data-rows]').innerHTML = rows.join('');

    const report = makeReport();
    const whole = [];
    const j = viaJson(report);
    whole.push([`JSON.stringify(report)`, j.error ? `${j.error.name}: ${j.error.message.split('\n')[0].slice(0, 60)}` : 'sent', !j.error]);
    const c = await viaChannel(report);
    whole.push([`port.postMessage(report)`, c.error ? `${c.error.name}, nothing was sent` : 'sent', !c.error]);
    const m = await viaChannel(toMessage(report));
    const got = m.error ? null : fromMessage(m.value);
    whole.push([`port.postMessage(toMessage(report)), then fromMessage()`, got ? `arrived: ${got.total.format()}, createdAt is a Date: ${got.createdAt instanceof Date}, tags is a Set: ${got.tags instanceof Set}` : m.error.message, !!got && got.createdAt instanceof Date]);
    host.querySelector('[data-whole]').innerHTML = `<div style="font-weight:700;margin-bottom:4px;color:var(--casebook-ink);">Sending the whole report</div>` + whole.map(([what, res, ok]) => `<div style="margin:3px 0;"><code style="${MONO}">${what}</code> <span style="color:${ok ? OK : BAD};">${ok ? '✓' : '✗'} ${res}</span></div>`).join('');
    host.querySelector('[data-status]').textContent = 'Every result above came from a real JSON round trip or a real MessageChannel postMessage in this tab.';
  };

  host.querySelector('[data-run]').addEventListener('click', run);
  host.querySelector('[data-buf]').addEventListener('click', () => {
    const out = host.querySelector('[data-bufout]');
    const a = new Uint8Array(32 * 1024 * 1024).fill(7).buffer;
    let t = performance.now();
    structuredClone(a);
    const copyMs = performance.now() - t;
    const b = new Uint8Array(32 * 1024 * 1024).fill(7).buffer;
    t = performance.now();
    const moved = structuredClone(b, { transfer: [b] });
    const moveMs = performance.now() - t;
    out.innerHTML = `Copy: <b>${copyMs.toFixed(1)} ms</b>, the original still has ${a.byteLength.toLocaleString()} bytes.<br>Transfer: <b>${moveMs.toFixed(1)} ms</b>, the original now has ${b.byteLength} bytes (detached) and the copy has ${moved.byteLength.toLocaleString()}.`;
  });
  run();
}
