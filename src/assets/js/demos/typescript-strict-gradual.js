
const BASELINE = { 'src/cart.ts': 14, 'src/checkout.ts': 9, 'src/search.ts': 22, 'src/legacy/report.ts': 61 };
const PRS = [
  ['#412 Tidy cart totals', { 'src/cart.ts': 8 }],
  ['#413 Add gift cards', { 'src/gift-cards.ts': 3 }],
  ['#414 Search tweaks', { 'src/search.ts': 18, 'src/checkout.ts': 10 }],
  ['#415 Fix nulls in checkout', { 'src/checkout.ts': 2 }],
];

function ratchet(base, changes) {
  const now = { ...base, ...changes };
  const worse = Object.entries(now).filter(([f, n]) => n > (base[f] ?? 0));
  return { now, worse };
}

const total = (o) => Object.values(o).reduce((a, b) => a + b, 0);

export function initDemo(root) {
  const host = root.querySelector('[data-runner]');
  host.innerHTML = `
    <div class="dk-flex dk-wrap dk-gap-8 dk-mt-12">
      <button class="dk-btn" type="button" data-run>Check four pull requests</button>
    </div>
    <div class="dk-mt-10 dk-fs-12-5 dk-ink dk-overflow-x-auto" data-out role="status"></div>`;

  host.querySelector('[data-run]').addEventListener('click', () => {
    let base = { ...BASELINE };
    const rows = PRS.map(([title, changes]) => {
      const before = total(base);
      const { now, worse } = ratchet(base, changes);
      if (worse.length) {
        return `<tr><td class="dk-p-4-6 dk-border-t dk-va-top">${title}</td><td class="dk-p-4-6 dk-border-t dk-va-top dk-bad dk-fw-600">Fail</td><td class="dk-p-4-6 dk-border-t dk-va-top">${worse.map(([f, n]) => `${f}: ${base[f] ?? 0} → ${n}`).join('<br>')}</td><td class="dk-p-4-6 dk-border-t dk-va-top">${before}</td></tr>`;
      }
      base = now;
      return `<tr><td class="dk-p-4-6 dk-border-t dk-va-top">${title}</td><td class="dk-p-4-6 dk-border-t dk-va-top dk-ok dk-fw-600">Pass</td><td class="dk-p-4-6 dk-border-t dk-va-top">Baseline lowered</td><td class="dk-p-4-6 dk-border-t dk-va-top">${total(base)}</td></tr>`;
    });
    host.querySelector('[data-out]').innerHTML = `<table class="dk-collapse dk-w-full"><thead><tr><th class="dk-text-start dk-p-4-6" scope="col">Pull request</th><th class="dk-text-start dk-p-4-6" scope="col">Ratchet</th><th class="dk-text-start dk-p-4-6" scope="col">Why</th><th class="dk-text-start dk-p-4-6" scope="col">Strict errors</th></tr></thead><tbody>${rows.join('')}</tbody></table>
      <p class="dk-m-t6">Started at ${total(BASELINE)} strict errors. #414 fixed four in search but added one in checkout, and the per-file check still failed it.</p>`;
  });
}
