(() => {
  const { cfg, post } = window.__casebookFrame;
  const { computeAccessibleName, getRole, isInaccessible } = window.__names;
  const clean = (s) => s.replace(/\s+/g, ' ').trim();
  const ACTIVE = new Set(['button', 'link', 'checkbox', 'radio', 'switch', 'gridcell', 'option', 'textbox', 'searchbox', 'combobox', 'slider', 'spinbutton', 'tab', 'menuitem', 'heading']);
  const STATES = [['aria-pressed', 'pressed', 'not pressed'], ['aria-selected', 'selected', 'not selected'], ['aria-checked', 'checked', 'not checked'], ['aria-expanded', 'expanded', 'collapsed']];
  const LIVE = '[role=status],[role=alert],[role=log],output,[aria-live]:not([aria-live=off])';

  function describe(el) {
    const role = getRole(el);
    const words = [clean(computeAccessibleName(el)) || clean(el.textContent).slice(0, 300)];
    if (ACTIVE.has(role)) words.push(role === 'button' && el.hasAttribute('aria-pressed') ? 'toggle button' : role);
    for (const [attr, on, off] of STATES) if (el.hasAttribute(attr)) words.push(el.getAttribute(attr) === 'true' ? on : off);
    if (el.matches('input[type=checkbox], input[type=radio]')) words.push(el.checked ? 'checked' : 'not checked');
    if (el.disabled || el.getAttribute('aria-disabled') === 'true') words.push('dimmed');
    return words.filter(Boolean).join(', ');
  }

  let current = null;
  let queued = false;
  const report = () => {
    queued = false;
    if (!current?.isConnected) return post('focus', { text: '', x: 0, y: 0, w: 0, h: 0 });
    const box = current.getBoundingClientRect();
    post('focus', { text: describe(current), x: box.left, y: box.top, w: box.width, h: box.height });
  };
  const soon = () => { if (!queued) { queued = true; requestAnimationFrame(report); } };

  addEventListener('focusin', (e) => { current = e.target; soon(); });
  addEventListener('focusout', () => setTimeout(() => {
    if (document.activeElement === document.body) { current = null; soon(); }
  }));
  addEventListener('scroll', soon, true);

  const heard = new Map();
  new MutationObserver((changes) => {
    soon();
    for (const change of changes) {
      const region = (change.target.closest ? change.target : change.target.parentElement)?.closest(LIVE);
      if (!region) continue;
      const words = clean(region.textContent);
      if (words && words !== heard.get(region)) post('said', { text: words });
      heard.set(region, words);
    }
  }).observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true });

  // What a screen reader would stop on: controls and headings, then text that is not inside one.
  const stops = () => [...document.body.querySelectorAll('*')].filter((el) => {
    if (isInaccessible(el)) return false;
    if (ACTIVE.has(getRole(el))) return true;
    if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) return false;
    for (let up = el.parentElement; up; up = up.parentElement) if (ACTIVE.has(getRole(up))) return false;
    return true;
  });

  addEventListener('message', (e) => {
    if (e.source !== window.parent || e.data?.token !== cfg.token || e.data.type !== 'reader') return;
    if (e.data.move === 0) return current?.click();
    const list = stops();
    const at = list.indexOf(current);
    const next = list[at === -1 ? (e.data.move > 0 ? 0 : list.length - 1) : Math.max(0, Math.min(list.length - 1, at + e.data.move))];
    if (!next) return;
    current = next;
    if (next.matches('a[href], button, input, select, textarea, summary, [tabindex]')) next.focus();
    next.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    soon();
  });
})();
