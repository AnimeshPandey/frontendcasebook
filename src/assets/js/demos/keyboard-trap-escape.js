import { wireToggleDemo } from './_demo-utils.js';

const FIELD = 'width:100%;box-sizing:border-box;padding:7px 9px;border-radius:6px;border:1px solid var(--casebook-border);background:var(--casebook-bg);color:var(--casebook-ink);font:inherit;font-size:14px;';
const LABEL = 'display:block;margin:0 0 4px;font-size:12.5px;color:var(--casebook-ink-muted);';
const MONO = 'font-family:var(--casebook-mono,monospace);font-size:12px;';
const INDENT = '  ';

let teardown = null;

function setup(vp, mode) {
  teardown?.();
  const ac = new AbortController();
  teardown = () => ac.abort();
  const fixed = mode === 'fixed';

  vp.innerHTML = `
    <form data-form style="display:grid;gap:10px;padding:12px;border:1px solid var(--casebook-border);border-radius:10px;background:var(--casebook-surface-2);">
      <div><label for="cbk-kte-name" style="${LABEL}">Name</label><input id="cbk-kte-name" data-name="Name field" style="${FIELD}" value="debounce.js"></div>
      <div>
        <label for="cbk-kte-code" style="${LABEL}">Code</label>
        <textarea id="cbk-kte-code" data-name="Code box" rows="4" spellcheck="false" ${fixed ? 'aria-describedby="cbk-kte-hint"' : ''} style="${FIELD}${MONO}font-size:13px;resize:vertical;">function wait(ms) {
return new Promise((r) =&gt; setTimeout(r, ms));
}</textarea>
        ${fixed ? '<p id="cbk-kte-hint" style="margin:4px 0 0;font-size:12px;color:var(--casebook-ink-muted);">Tab indents. Press Esc, then Tab, to leave the code box.</p>' : ''}
      </div>
      <label style="display:flex;gap:8px;align-items:center;font-size:13.5px;color:var(--casebook-ink);"><input type="checkbox" data-name="Public checkbox"> Public</label>
      <div><button type="submit" data-name="Save button" style="padding:7px 16px;border-radius:6px;border:1px solid var(--casebook-border);background:var(--casebook-bg);color:var(--casebook-ink);font:inherit;font-size:13.5px;cursor:pointer;">Save</button></div>
    </form>
    <p data-focus aria-live="polite" style="margin:10px 0 2px;font-size:13px;color:var(--casebook-ink);">Click into the Name field, then use Tab.</p>
    <p data-count style="margin:0;${MONO}color:var(--casebook-ink-muted);"></p>`;

  const form = vp.querySelector('[data-form]');
  const code = vp.querySelector('#cbk-kte-code');
  const focusLine = vp.querySelector('[data-focus]');
  const count = vp.querySelector('[data-count]');
  let swallowed = 0;
  let released = false;
  let reachedSave = false;

  const report = () => {
    count.textContent = `Tabs the code box kept: ${swallowed}${fixed ? ` · Esc armed: ${released ? 'yes' : 'no'}` : ''}`;
  };

  const indent = (outdent) => {
    const { selectionStart: s, value } = code;
    const lineStart = value.lastIndexOf('\n', s - 1) + 1;
    if (!outdent) {
      code.setRangeText(INDENT, s, code.selectionEnd, 'end');
      return;
    }
    const lead = value.slice(lineStart, lineStart + INDENT.length).match(/^ {1,2}/)?.[0].length || 0;
    if (lead) code.setRangeText('', lineStart, lineStart + lead, 'preserve');
  };

  code.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && fixed) {
      released = true;
      report();
      return;
    }
    if (e.key !== 'Tab') {
      if (!['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) released = false;
      report();
      return;
    }
    if (fixed && released) {
      released = false;
      report();
      return;
    }
    e.preventDefault();
    if (fixed || !e.shiftKey) indent(e.shiftKey);
    swallowed++;
    report();
  }, { signal: ac.signal });

  vp.addEventListener('focusin', (e) => {
    const name = e.target.dataset?.name;
    if (!name) return;
    if (name === 'Save button') reachedSave = true;
    focusLine.textContent = `Focus is on: ${name}.${reachedSave ? ' You reached Save with the keyboard.' : ''}`;
  }, { signal: ac.signal });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    focusLine.textContent = 'Saved.';
  }, { signal: ac.signal });

  report();
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
