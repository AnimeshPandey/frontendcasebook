import { wireToggleDemo } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'min-height:40px;padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const STATUSES = ['packed', 'shipped', 'delivered', 'returned'];
const TOOL = {
  name: 'get_order',
  description: 'Get the current status of one order by its ID.',
  inputSchema: { type: 'object', properties: { id: { type: 'string', description: 'Order ID, like A-1042' } }, required: ['id'] },
};
const est = (s) => Math.round(s.length / 4);

function makeDb() {
  const db = new Map();
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 5000; i++) {
    const id = `A-${String(i).padStart(4, '0')}`;
    db.set(id, { id, status: STATUSES[Math.floor(rand() * 4)], total: (10 + rand() * 190).toFixed(2), city: ['Leeds', 'York', 'Hull', 'Bath'][i % 4] });
  }
  db.get('A-1042').status = 'packed';
  return db;
}

function setup(vp, mode) {
  const fixed = mode === 'fixed';
  const db = makeDb();
  const snapshot = ['id,status,total,city', ...[...db.values()].map((o) => `${o.id},${o.status},${o.total},${o.city}`)].join('\n');
  vp.innerHTML = `
    <p style="margin:0;font-size:13px;">A support assistant answers questions about 5,000 orders. ${fixed ? 'It has one MCP tool that looks up a single order.' : 'Its prompt includes this morning\'s full order export.'}</p>
    <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:8px;">
      <button type="button" data-ship style="${BTN}">Warehouse ships A-1042</button>
      <button type="button" data-ask style="${BTN}font-weight:600;">Ask: where is order A-1042?</button>
    </div>
    <pre data-call tabindex="0" aria-label="Call" style="margin:8px 0 0;padding:6px 8px;border:1px solid var(--casebook-border);border-radius:6px;font-size:11.5px;white-space:pre-wrap;overflow-wrap:anywhere;max-height:150px;overflow:auto;">${fixed ? JSON.stringify(TOOL, null, 1) : `${snapshot.slice(0, 160)}…\n(${db.size.toLocaleString('en-GB')} rows)`}</pre>
    <div data-out role="status" style="margin-top:6px;font-size:13px;line-height:1.6;color:var(--casebook-ink);"></div>`;
  const $ = (s) => vp.querySelector(s);

  $('[data-ship]').addEventListener('click', () => {
    db.get('A-1042').status = 'shipped';
    $('[data-out]').textContent = 'A-1042 is now shipped in the live database.';
  });
  $('[data-ask]').addEventListener('click', () => {
    const live = db.get('A-1042').status;
    if (!fixed) {
      const status = snapshot.match(/^A-1042,(\w+)/m)[1];
      const tokens = est(snapshot);
      $('[data-out]').innerHTML = `Answer: "A-1042 is ${status}."<br><strong style="color:${status === live ? 'inherit' : BAD};">${status === live ? 'Right, for now.' : `Wrong: it's ${live} in the live database.`}</strong> That question cost about ${tokens.toLocaleString('en-GB')} tokens of prompt, because every order went along with it, as of this morning.`;
      return;
    }
    const call = { jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'get_order', arguments: { id: 'A-1042' } } };
    const result = db.get('A-1042');
    $('[data-call]').textContent = `→ ${JSON.stringify(call)}\n← ${JSON.stringify({ content: [{ type: 'text', text: JSON.stringify(result) }] })}`;
    const tokens = est(JSON.stringify(TOOL)) + est(JSON.stringify(result));
    $('[data-out]').innerHTML = `Answer: "A-1042 is ${result.status}."<br><strong style="color:${OK};">Live and right.</strong> The tool definition and one order cost about ${tokens} tokens of context.`;
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
