import { wireToggleDemo } from './_demo-utils.js';

const FIELD = 'width:100%;box-sizing:border-box;padding:7px 9px;border-radius:6px;border:1px solid var(--casebook-border);background:var(--casebook-bg);color:var(--casebook-ink);font:inherit;font-size:14px;';
const MONO = 'font-family:var(--casebook-mono,monospace);font-size:12px;';
const INDENT = '  ';

let teardown = null;

function setup(vp, mode) {
  teardown?.();
  const ac = new AbortController();
  teardown = () => ac.abort();
  const fixed = mode === 'fixed';

  vp.innerHTML = `
    <form class="dk-grid dk-gap-10 dk-p-12 dk-border dk-r-10 dk-bg-surface-2" data-form>
      <div><label class="dk-block dk-m-b4 dk-fs-12-5 dk-muted" for="cbk-kte-name">Name</label><input class="dk-w-full dk-border-box dk-p-7-9 dk-r-6 dk-border dk-bg dk-ink dk-font-inherit dk-fs-14" id="cbk-kte-name" data-name="Name field" value="debounce.js"></div>
      <div>
        <label class="dk-block dk-m-b4 dk-fs-12-5 dk-muted" for="cbk-kte-code">Code</label>
        <textarea id="cbk-kte-code" data-name="Code box" rows="4" spellcheck="false" ${fixed ? 'aria-describedby="cbk-kte-hint"' : ''} style="${FIELD}${MONO}font-size:13px;resize:vertical;">function wait(ms) {
return new Promise((r) =&gt; setTimeout(r, ms));
}</textarea>
        ${fixed ? '<p class="dk-m-t4 dk-fs-12 dk-muted" id="cbk-kte-hint">Tab indents. Press Esc, then Tab, to leave the code box.</p>' : ''}
      </div>
      <label class="dk-flex dk-gap-8 dk-items-center dk-fs-13-5 dk-ink"><input type="checkbox" data-name="Public checkbox"> Public</label>
      <div><button class="dk-btn" type="submit" data-name="Save button">Save</button></div>
    </form>
    <p class="dk-m-10-0-2 dk-fs-13 dk-ink" data-focus aria-live="polite">Click into the Name field, then use Tab.</p>
    <p class="dk-m-0 dk-mono dk-fs-12 dk-muted" data-count></p>`;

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
