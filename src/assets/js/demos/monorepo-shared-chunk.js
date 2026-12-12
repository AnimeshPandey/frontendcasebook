const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'min-height:40px;padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const TD = 'padding:4px 6px;border-top:1px solid var(--casebook-border);text-align:end;';
const ROUTES = ['home', 'search', 'checkout', 'account'];
const ALL = ROUTES;
const MODS = [
  ['react', 45, ALL],
  ['@shop/ui', 18, ALL],
  ['@shop/analytics', 6, ALL],
  ['@shop/i18n', 12, ALL],
  ['@shop/feature-flags', 4, ALL],
  ['@shop/markdown', 31, ['home']],
  ['@shop/carousel', 14, ['home']],
  ['@shop/search-index', 64, ['search']],
  ['@shop/payments', 38, ['checkout']],
  ['@shop/charts', 52, ['account']],
  ['@shop/address', 22, ['checkout', 'account']],
  ['@shop/date', 9, ['checkout', 'account']],
  ['@shop/forms', 16, ['checkout', 'account']],
];

function vendorChunks() {
  return { vendor: MODS.map((m) => m[0]) };
}

function graphChunks() {
  const chunks = {};
  for (const [name, , users] of MODS) {
    const key = name === 'react' ? 'react' : users.length === 1 ? users[0] : `shared-${users.join('+')}`;
    (chunks[key] ??= []).push(name);
  }
  return chunks;
}

const size = (names) => names.reduce((a, n) => a + MODS.find((m) => m[0] === n)[1], 0);
const usedBy = (route, names) => names.some((n) => MODS.find((m) => m[0] === n)[2].includes(route));
const perRoute = (chunks, route) => Object.values(chunks).filter((c) => usedBy(route, c)).reduce((a, c) => a + size(c), 0);
const afterBump = (chunks, mod, route) => Object.values(chunks).filter((c) => c.includes(mod) && usedBy(route, c)).reduce((a, c) => a + size(c), 0);

export function initDemo(root) {
  const host = root.querySelector('[data-runner]');
  host.innerHTML = `
    <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:12px;">
      <button type="button" data-run style="${BTN}font-weight:600;">Build both ways</button>
    </div>
    <div data-out role="status" style="margin-top:10px;font-size:12.5px;color:var(--casebook-ink);overflow-x:auto;"></div>`;

  host.querySelector('[data-run]').addEventListener('click', () => {
    const before = vendorChunks();
    const after = graphChunks();
    const rows = ROUTES.map((r) => `<tr><th scope="row" style="text-align:start;padding:4px 6px;border-top:1px solid var(--casebook-border);font-weight:500;">/${r}</th><td style="${TD}color:${BAD};">${perRoute(before, r)} KB</td><td style="${TD}color:${OK};">${perRoute(after, r)} KB</td><td style="${TD}">${afterBump(before, '@shop/date', r)} → ${afterBump(after, '@shop/date', r)}</td></tr>`).join('');
    host.querySelector('[data-out]').innerHTML = `
      <table style="border-collapse:collapse;width:100%;">
        <thead><tr><th scope="col" style="text-align:start;padding:4px 6px;">Route</th><th scope="col" style="text-align:end;padding:4px 6px;">Vendor chunk</th><th scope="col" style="text-align:end;padding:4px 6px;">Graph split</th><th scope="col" style="text-align:end;padding:4px 6px;">After a date bump</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
      <p style="margin:6px 0 0;">The last column is what returning visitors download again after a small change to <code>@shop/date</code>, in KB. The vendor build made ${Object.keys(before).length} shared chunk of ${size(before.vendor)} KB. The graph build made ${Object.keys(after).length} chunks: ${Object.entries(after).map(([k, v]) => `${k} (${size(v)} KB)`).join(', ')}. Sizes are sample gzipped figures.</p>`;
  });
}
