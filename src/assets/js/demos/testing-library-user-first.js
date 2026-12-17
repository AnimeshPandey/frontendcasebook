const ICON = '<svg aria-hidden="true" width="14" height="14" viewBox="0 0 14 14"><path d="M3 4h8M5 4V2h4v2M4 4l1 8h4l1-8" fill="none" stroke="currentColor"/></svg>';
const VERSIONS = [
  { label: 'Original', markup: '<button class="btn-danger">Delete</button>', works: true, note: 'Works for everyone' },
  { label: 'Class renamed in a refactor', markup: '<button class="button button--danger">Delete</button>', works: true, note: 'Works for everyone' },
  { label: 'Rebuilt as a div', markup: '<div class="btn-danger">Delete</div>', works: false, note: 'No keyboard focus, not announced as a button' },
  { label: 'Icon only, no label', markup: `<button class="btn-danger">${ICON}</button>`, works: false, note: 'Screen readers announce just "button"' },
];
const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const MONO = 'font-family:var(--casebook-mono,monospace);font-size:12px;';

const isButton = (el) => el.tagName === 'BUTTON' || el.getAttribute('role') === 'button';

const visibleText = (el) => [...el.childNodes].map((n) => {
  if (n.nodeType === Node.TEXT_NODE) return n.textContent;
  if (n.nodeType === Node.ELEMENT_NODE && n.getAttribute('aria-hidden') !== 'true') return visibleText(n);
  return '';
}).join('');

// ponytail: aria-label, aria-labelledby and text only; full accname covers far more
const accessibleName = (el, root) => {
  const by = el.getAttribute('aria-labelledby');
  if (by) return by.split(/\s+/).map((id) => root.querySelector(`#${CSS.escape(id)}`)?.textContent || '').join(' ').trim();
  return (el.getAttribute('aria-label') || visibleText(el)).trim();
};

const getByRole = (root, name) => {
  const hits = [...root.querySelectorAll('*')].filter((el) => isButton(el) && name.test(accessibleName(el, root)));
  if (hits.length !== 1) throw new Error(hits.length ? 'Found more than one' : 'Unable to find role="button" with name /delete/i');
  return hits[0];
};

const runTest = (markup, find) => {
  const root = document.createElement('div');
  root.innerHTML = markup;
  let deleted = 0;
  root.firstElementChild.addEventListener('click', () => { deleted++; });
  try {
    const el = find(root);
    if (!el) throw new Error('querySelector returned null');
    el.click();
    return deleted ? { pass: true } : { pass: false, why: 'onDelete not called' };
  } catch (e) {
    return { pass: false, why: e.message };
  }
};

export function initDemo(root) {
  const host = root.querySelector('[data-runner]');
  if (!host) return;
  host.innerHTML = `
    <div style="margin-top:14px;">
      <button type="button" data-run style="padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);">Run both tests</button>
      <div role="region" tabindex="0" aria-label="Test verdicts" style="overflow-x:auto;margin-top:10px;">
        <table style="width:100%;min-width:520px;border-collapse:collapse;font-size:12.5px;color:var(--casebook-ink);">
          <caption style="text-align:left;font-size:12.5px;color:var(--casebook-ink-muted);padding-bottom:6px;">Verdicts of each test against four versions of the Delete button</caption>
          <thead><tr style="text-align:left;border-bottom:1px solid var(--casebook-border);">
            <th scope="col" style="padding:6px 8px 6px 0;">Version</th>
            <th scope="col" style="padding:6px 8px;">For users</th>
            <th scope="col" style="padding:6px 8px;"><code>querySelector('.btn-danger')</code></th>
            <th scope="col" style="padding:6px 0 6px 8px;"><code>getByRole('button', { name: /delete/i })</code></th>
          </tr></thead>
          <tbody data-rows></tbody>
        </table>
      </div>
      <p data-summary role="status" style="margin:8px 0 0;font-size:13px;color:var(--casebook-ink);"></p>
    </div>`;

  const rows = host.querySelector('[data-rows]');
  const summary = host.querySelector('[data-summary]');

  const cell = (result, works) => {
    const right = result.pass === works;
    const verdict = result.pass ? 'Pass' : 'Fail';
    const tag = right ? 'correct' : (result.pass ? 'missed a real bug' : 'false alarm');
    return `<td style="padding:8px;vertical-align:top;"><strong style="color:${right ? OK : BAD};">${verdict}</strong> <span style="color:${right ? 'var(--casebook-ink-muted)' : BAD};">(${tag})</span>${result.why ? `<div style="${MONO}color:var(--casebook-ink-muted);margin-top:2px;">${result.why}</div>` : ''}</td>`;
  };

  const run = () => {
    let selectorWrong = 0;
    let roleWrong = 0;
    rows.innerHTML = VERSIONS.map((v) => {
      const sel = runTest(v.markup, (r) => r.querySelector('.btn-danger'));
      const role = runTest(v.markup, (r) => getByRole(r, /delete/i));
      if (sel.pass !== v.works) selectorWrong++;
      if (role.pass !== v.works) roleWrong++;
      const escaped = v.markup.replace(/</g, '&lt;').replace(/<svg.*<\/svg>|&lt;svg.*&lt;\/svg>/, '&lt;svg aria-hidden…/>');
      return `<tr style="border-bottom:1px solid var(--casebook-border);">
        <td style="padding:8px 8px 8px 0;vertical-align:top;"><div>${v.label}</div><div style="${MONO}color:var(--casebook-ink-muted);margin-top:2px;">${escaped}</div></td>
        <td style="padding:8px;vertical-align:top;color:${v.works ? OK : BAD};">${v.note}</td>
        ${cell(sel, v.works)}${cell(role, v.works)}
      </tr>`;
    }).join('');
    summary.textContent = `Selector test: ${selectorWrong} of 4 verdicts wrong. Role test: ${roleWrong} of 4 wrong.`;
  };

  host.querySelector('[data-run]').addEventListener('click', run);
}
