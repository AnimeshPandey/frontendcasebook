import { wireToggleDemo } from './_demo-utils.js';

const NAV = ['World', 'Business', 'Tech', 'Science', 'Culture', 'Sport', 'Opinion'];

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
    <div class="dk-flex dk-wrap dk-gap-8 dk-items-center dk-mb-8">
      <button class="dk-btn" type="button" data-start>Start here</button>
      <span class="dk-fs-12-5 dk-muted">then press Tab</span>
    </div>
    <div class="cbk-skl dk-relative dk-h-300 dk-overflow-auto dk-border dk-r-10 dk-bg-surface dk-ink dk-font-13-5-1-45-system-ui-sans-serif" data-scroller tabindex="-1">
      <a href="#cbk-skl-main" class="cbk-skl__skip" data-skip data-name="Skip to main content" ${fixed ? '' : 'style="display:none"'}>Skip to main content</a>
      <header class="dk-position-sticky dk-top-0 dk-z-2 dk-min-h-56 dk-border-box dk-flex dk-wrap dk-gap-4-12 dk-items-center dk-p-6-12 dk-bg-surface-2 dk-border-b" data-header>
        <a class="dk-fw-700 dk-ink dk-text-decoration-none" href="#" data-name="Logo link">Daily Ledger</a>
        ${NAV.map((n) => `<a href="#" data-name="${n} link">${n}</a>`).join('')}
        <input class="dk-w-90 dk-p-2-6 dk-border dk-r-4 dk-font-inherit dk-fs-12-5" aria-label="Search" placeholder="Search" data-name="Search box">
        <a href="#" data-name="Sign in link">Sign in</a>
      </header>
      <div aria-hidden="true" style="height:240px;margin:10px 12px;border-radius:8px;background:repeating-linear-gradient(135deg,var(--casebook-surface-2) 0 12px,var(--casebook-surface) 12px 24px);display:grid;place-items:center;color:var(--casebook-ink-faint);font-size:12px;">Advertisement</div>
      <main class="dk-p-4-12-16" id="cbk-skl-main" data-main ${fixed ? 'tabindex="-1"' : ''} data-name="Main content">
        <h3 class="dk-m-4-0-6 dk-fs-16">Harbour bridge reopens after two-year repair</h3>
        <p class="dk-m-b8">The bridge carries 40,000 vehicles a day. Engineers replaced the deck joints and repainted the main span.</p>
        <a href="#" data-name="Read the full story link" data-goal>Read the full story</a>
        <p class="dk-m-t12 dk-muted">Cyclists get a separated lane on both sides from next month.</p>
        <p class="dk-m-t10 dk-muted">Night closures continue on weekdays until the lighting work is finished in spring.</p>
        <p class="dk-m-t10 dk-muted">The ferry timetable returns to its winter schedule on Monday.</p>
        <p class="dk-m-t10 dk-muted">Parking on the north approach stays suspended while the new barriers are tested.</p>
      </main>
    </div>
    <p class="dk-m-10-0-2 dk-fs-13 dk-ink" data-focus aria-live="polite">Press "Start here", then Tab.</p>
    <p class="dk-m-0 dk-mono dk-fs-12 dk-muted" data-count></p>`;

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
