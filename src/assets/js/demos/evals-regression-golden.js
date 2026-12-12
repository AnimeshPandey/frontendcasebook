const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'min-height:40px;padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const ICON = '<svg aria-hidden="true"></svg>';
const CASES = [
  { id: 'Delete account', check: ['critical tone', (b) => b.matches('.btn--critical') && b.textContent.trim()],
    v1: '<button class="btn btn--critical" type="button">Delete account</button>', v2: '<button type="button" class="btn btn--critical">Delete account</button>' },
  { id: 'Close (icon only)', check: ['has an accessible name', (b) => b.getAttribute('aria-label') || b.textContent.trim()],
    v1: `<button class="btn btn--icon" type="button" aria-label="Close">${ICON}</button>`, v2: '<button type="button" class="btn btn--icon"><svg></svg></button>' },
  { id: 'Save form', check: ['submits the form', (b) => b.getAttribute('type') === 'submit'],
    v1: '<button class="btn btn--primary" type="submit">Save</button>', v2: '<button type="submit" class="btn btn--primary">Save</button>' },
  { id: 'Saving…', check: ["can't be pressed twice", (b) => b.hasAttribute('disabled')],
    v1: '<button class="btn btn--primary" type="submit" disabled aria-busy="true">Saving…</button>', v2: '<button type="submit" class="btn btn--primary" disabled>Saving…</button>' },
  { id: 'See pricing', check: ['is a real link', (b) => b.matches('a[href]')],
    v1: '<a class="btn btn--secondary" href="/pricing">See pricing</a>', v2: '<button type="button" class="btn btn--secondary" onclick="location.href=\'/pricing\'">See pricing</button>' },
  { id: 'Small cancel', check: ['small size', (b) => b.matches('.btn--sm')],
    v1: '<button class="btn btn--secondary btn--sm" type="button">Cancel</button>', v2: '<button type="button" class="btn btn--secondary btn--sm">Cancel</button>' },
  { id: 'Download CSV', check: ['has visible text', (b) => /Download/.test(b.textContent)],
    v1: `<button class="btn" type="button">${ICON} Download CSV</button>`, v2: '<button type="button" class="btn"><svg></svg>Download CSV</button>' },
  { id: 'More actions', check: ['named, opens a menu', (b) => b.getAttribute('aria-label') && b.getAttribute('aria-haspopup') === 'menu'],
    v1: `<button class="btn btn--icon" type="button" aria-label="More actions" aria-haspopup="menu">${ICON}</button>`, v2: '<button type="button" class="btn btn--icon" aria-label="More actions" aria-haspopup="menu"><svg></svg></button>' },
];
const SHOWCASE = ['Delete account', 'Save form', 'Small cancel'];
const parse = (html) => new DOMParser().parseFromString(html, 'text/html').body.firstElementChild;

export function initDemo(root) {
  const runner = root.querySelector('[data-runner]');
  runner.innerHTML = `
    <p style="margin:12px 0 0;font-size:13px;">Prompt v2 adds "keep the markup minimal". Its three showcase examples (${SHOWCASE.join(', ')}) looked fine.</p>
    <button type="button" data-run style="${BTN}font-weight:600;margin-top:8px;">Run the evals on v1 and v2</button>
    <div data-out role="status" style="margin-top:10px;font-size:12.5px;line-height:1.6;color:var(--casebook-ink);overflow-x:auto;"></div>`;
  runner.querySelector('[data-run]').addEventListener('click', () => {
    const rows = CASES.map((c) => {
      const exact = c.v2 === c.v1;
      const [label, fn] = c.check;
      return { id: c.id, label, exact, v1: !!fn(parse(c.v1)), v2: !!fn(parse(c.v2)) };
    });
    const mark = (ok) => (ok ? `<span style="color:${OK};">✓</span>` : `<span style="color:${BAD};">✕</span>`);
    const exactFails = rows.filter((r) => !r.exact).length;
    const regressions = rows.filter((r) => r.v1 && !r.v2);
    runner.querySelector('[data-out]').innerHTML = `
      <table style="border-collapse:collapse;width:100%;">
        <thead><tr><th scope="col" style="text-align:start;">Case</th><th scope="col">Exact v2</th><th scope="col">Check</th><th scope="col">v1</th><th scope="col">v2</th></tr></thead>
        <tbody>${rows.map((r) => `<tr style="border-top:1px solid var(--casebook-border);"><th scope="row" style="text-align:start;font-weight:500;">${r.id}</th><td style="text-align:center;">${mark(r.exact)}</td><td>${r.label}</td><td style="text-align:center;">${mark(r.v1)}</td><td style="text-align:center;">${mark(r.v2)}</td></tr>`).join('')}</tbody>
      </table>
      <p style="margin:6px 0 0;"><strong>Exact match against golden files:</strong> v2 fails ${exactFails} of ${rows.length}, mostly because attributes changed order. Too noisy to read.</p>
      <p style="margin:4px 0 0;"><strong style="color:${BAD};">Property checks: v2 breaks ${regressions.length}</strong> (${regressions.map((r) => `${r.id}: ${r.label}`).join('; ')}). Neither is in the showcase.</p>`;
  });
}
