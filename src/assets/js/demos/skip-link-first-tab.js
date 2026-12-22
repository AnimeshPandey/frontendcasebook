import { wireToggleDemo } from './_demo-utils.js';

const NAV = ['World', 'Business', 'Tech', 'Science', 'Culture', 'Sport', 'Opinion'];
const MONO = 'font-family:var(--casebook-mono,monospace);font-size:12px;';
const HEADER = 56;

let teardown = null;

function setup(vp, mode) {
  teardown?.();
  const ac = new AbortController();
  teardown = () => ac.abort();
  const fixed = mode === 'fixed';

  vp.innerHTML = `
    <style>
      .cbk-skl a { color:var(--casebook-accent); }
      .cbk-skl header a, .cbk-skl header input { display:inline-block; min-height:24px; line-height:24px; box-sizing:border-box; }
      .cbk-skl a:focus-visible, .cbk-skl input:focus-visible, .cbk-skl main:focus-visible { outline:3px solid var(--casebook-accent); outline-offset:2px; }
      .cbk-skl__skip { position:absolute; left:8px; top:-48px; z-index:5; padding:8px 12px; border-radius:6px; background:var(--casebook-ink); color:var(--casebook-bg) !important; font-weight:600; text-decoration:none; }
      .cbk-skl__skip:focus { top:8px; }
    </style>
    <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:8px;">
      <button class="dk-btn" type="button" data-start>Start here</button>
      <span style="font-size:12.5px;color:var(--casebook-ink-muted);">then press Tab</span>
    </div>
    <div class="cbk-skl" data-scroller tabindex="-1" style="position:relative;height:300px;overflow:auto;border:1px solid var(--casebook-border);border-radius:10px;background:var(--casebook-surface);color:var(--casebook-ink);font:13.5px/1.45 system-ui,sans-serif;">
      <a href="#cbk-skl-main" class="cbk-skl__skip" data-skip data-name="Skip to main content" ${fixed ? '' : 'style="display:none"'}>Skip to main content</a>
      <header data-header style="position:sticky;top:0;z-index:2;min-height:${HEADER}px;box-sizing:border-box;display:flex;flex-wrap:wrap;gap:4px 12px;align-items:center;padding:6px 12px;background:var(--casebook-surface-2);border-bottom:1px solid var(--casebook-border);">
        <a href="#" data-name="Logo link" style="font-weight:700;color:var(--casebook-ink);text-decoration:none;">Daily Ledger</a>
        ${NAV.map((n) => `<a href="#" data-name="${n} link">${n}</a>`).join('')}
        <input aria-label="Search" placeholder="Search" data-name="Search box" style="width:90px;padding:2px 6px;border:1px solid var(--casebook-border);border-radius:4px;font:inherit;font-size:12.5px;">
        <a href="#" data-name="Sign in link">Sign in</a>
      </header>
      <div aria-hidden="true" style="height:240px;margin:10px 12px;border-radius:8px;background:repeating-linear-gradient(135deg,var(--casebook-surface-2) 0 12px,var(--casebook-surface) 12px 24px);display:grid;place-items:center;color:var(--casebook-ink-faint);font-size:12px;">Advertisement</div>
      <main id="cbk-skl-main" data-main ${fixed ? 'tabindex="-1"' : ''} data-name="Main content" style="padding:4px 12px 16px;">
        <h3 style="margin:4px 0 6px;font-size:16px;">Harbour bridge reopens after two-year repair</h3>
        <p style="margin:0 0 8px;">The bridge carries 40,000 vehicles a day. Engineers replaced the deck joints and repainted the main span.</p>
        <a href="#" data-name="Read the full story link" data-goal>Read the full story</a>
        <p style="margin:12px 0 0;color:var(--casebook-ink-muted);">Cyclists get a separated lane on both sides from next month.</p>
        <p style="margin:10px 0 0;color:var(--casebook-ink-muted);">Night closures continue on weekdays until the lighting work is finished in spring.</p>
        <p style="margin:10px 0 0;color:var(--casebook-ink-muted);">The ferry timetable returns to its winter schedule on Monday.</p>
        <p style="margin:10px 0 0;color:var(--casebook-ink-muted);">Parking on the north approach stays suspended while the new barriers are tested.</p>
      </main>
    </div>
    <p data-focus aria-live="polite" style="margin:10px 0 2px;font-size:13px;color:var(--casebook-ink);">Press "Start here", then Tab.</p>
    <p data-count style="margin:0;${MONO}color:var(--casebook-ink-muted);"></p>`;

  const scroller = vp.querySelector('[data-scroller]');
  const header = vp.querySelector('[data-header]');
  const main = vp.querySelector('[data-main]');
  const focusLine = vp.querySelector('[data-focus]');
  const count = vp.querySelector('[data-count]');
  let tabs = 0;
  let done = false;

  const report = () => { count.textContent = `Tab presses: ${tabs}`; };

  vp.querySelector('[data-start]').addEventListener('click', (e) => {
    tabs = 0;
    done = false;
    scroller.scrollTop = 0;
    e.currentTarget.focus();
    focusLine.textContent = 'Ready. Press Tab.';
    report();
  }, { signal: ac.signal });

  vp.addEventListener('keydown', (e) => {
    if (e.key === 'Tab' && !e.shiftKey && !done) { tabs++; report(); }
  }, { signal: ac.signal, capture: true });

  scroller.addEventListener('click', (e) => {
    const a = e.target.closest('a');
    if (!a) return;
    e.preventDefault();
    if (!a.matches('[data-skip]')) return;
    main.focus({ preventScroll: true });
    scroller.scrollTop = main.offsetTop - header.offsetHeight - 8;
  }, { signal: ac.signal });

  vp.addEventListener('focusin', (e) => {
    const name = e.target.dataset?.name;
    if (!name) return;
    if (e.target.matches('[data-goal]') && !done) {
      done = true;
      focusLine.textContent = `Reached the article in ${tabs} Tab press${tabs === 1 ? '' : 'es'}.`;
      return;
    }
    if (!done) focusLine.textContent = `Focus is on: ${name}.`;
  }, { signal: ac.signal });

  report();
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
