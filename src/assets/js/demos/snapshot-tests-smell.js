import { wireToggleDemo } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'min-height:40px;padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const PARTS = ['Checkout', 'Summary', 'Row', 'Price', 'Label', 'Total', 'Button', 'Coupon', 'Field', 'Hint'];
const hash = (s, salt) => { let h = 7; for (const c of salt + s) h = Math.imul(h ^ c.charCodeAt(0), 2654435761) >>> 0; return h.toString(36).slice(-5); };

function diffLines() {
  const lines = [];
  for (let i = 0; i < 30; i++) {
    const part = PARTS[i % PARTS.length];
    lines.push(['-', `  <div class="${part}_root__${hash(part + i, 'a')}">`]);
    lines.push(['+', `  <div class="${part}_root__${hash(part + i, 'b')}">`]);
  }
  lines.splice(47, 0, ['-', '    £42.00'], ['+', '    £NaN']);
  return lines;
}

function setup(vp, mode) {
  const fixed = mode === 'fixed';
  vp.innerHTML = `
    <pre style="margin:0;padding:8px 10px;border:1px solid var(--casebook-border);border-radius:8px;font-size:12px;overflow:auto;"><code>${fixed
      ? "test('shows the order total', () => {\n  render(&lt;Checkout items={cart} /&gt;);\n  expect(screen.getByRole('status', { name: /total/i }))\n    .toHaveTextContent('£42.00');\n});"
      : "test('renders', () => {\n  const { container } = render(&lt;Checkout items={cart} /&gt;);\n  expect(container).toMatchSnapshot(); // 640 lines\n});"}</code></pre>
    <button type="button" data-run style="${BTN}font-weight:600;margin-top:8px;">Run tests on the pull request</button>
    <div data-review style="margin-top:8px;"></div>
    <div data-out role="status" style="margin-top:6px;font-size:13px;line-height:1.6;color:var(--casebook-ink);"></div>`;
  const $ = (s) => vp.querySelector(s);
  const out = $('[data-out]');

  $('[data-run]').addEventListener('click', () => {
    if (fixed) {
      $('[data-review]').innerHTML = `<pre style="margin:0;padding:8px 10px;border:1px solid ${BAD};border-radius:8px;font-size:12px;white-space:pre-wrap;">✕ shows the order total\n  Expected element to have text content: £42.00\n  Received: £NaN</pre>`;
      out.innerHTML = `<strong style="color:${OK};">The bug is the first line of the failure.</strong> The CSS module hashes changed too, and this test never looked at them.`;
      return;
    }
    const lines = diffLines();
    const started = performance.now();
    $('[data-review]').innerHTML = `
      <p style="margin:0 0 4px;font-size:13px;">› 1 snapshot failed. Press <code>u</code> to update. <span style="color:var(--casebook-ink-faint);">(${lines.length} changed lines)</span></p>
      <pre tabindex="0" aria-label="Snapshot diff" style="margin:0;height:170px;overflow:auto;padding:8px 10px;border:1px solid var(--casebook-border);border-radius:8px;font-size:12px;">${lines.map(([s, l]) => `<span style="color:${s === '-' ? BAD : OK};">${s} ${l.replace(/</g, '&lt;')}</span>`).join('\n')}</pre>
      <button type="button" data-approve style="${BTN}margin-top:6px;">Approve (jest -u)</button>`;
    out.textContent = 'Review the snapshot diff, then approve it or stop.';
    $('[data-approve]').addEventListener('click', () => {
      const secs = ((performance.now() - started) / 1000).toFixed(1);
      out.innerHTML = `Approved after ${secs} s. <strong style="color:${BAD};">Line 48 changed £42.00 to £NaN</strong>, between ${lines.length - 2} lines of renamed CSS classes. The snapshot now says £NaN is correct.`;
    });
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
