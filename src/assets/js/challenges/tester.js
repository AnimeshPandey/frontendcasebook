(() => {
  const { cfg, post } = window.__casebookFrame;
  const clock = window.__casebookClock;
  const { computeAccessibleName, getRole, isInaccessible } = window.__names;
  const STILL = Symbol('still');
  const plain = (v) => {
    if (Array.isArray(v)) return `[${v.map(plain).join(', ')}]`;
    return typeof v === 'string' ? v : JSON.stringify(v);
  };
  const seconds = (ms) => `${Number((ms / 1000).toFixed(2))} seconds`;

  const steps = [];
  let waited = 0;
  let looked = null;
  const step = (label, isWait) => {
    const last = steps.length - 1;
    if (isWait && waited) steps[last] = label;
    else if (steps[last] !== label) {
      if (steps.length === cfg.until) throw STILL;
      steps.push(label);
    }
    post('step', { index: steps.length - 1, label, clock: clock.now() });
  };

  const LIVE = '[role=status],[role=alert],[role=log],output,[aria-live]:not([aria-live=off])';
  const spoken = (el) => {
    const copy = el.cloneNode(true);
    copy.querySelectorAll('[aria-hidden=true]').forEach((x) => x.remove());
    return copy.textContent.replace(/\s+/g, ' ').trim();
  };
  const heard = [];
  const before = new Map();
  const listen = () => {
    document.querySelectorAll(LIVE).forEach((el) => before.set(el, spoken(el)));
    new MutationObserver((changes) => {
      const regions = new Set(changes.map((c) => (c.target.closest ? c.target : c.target.parentElement)?.closest(LIVE)).filter(Boolean));
      for (const el of regions) {
        const words = spoken(el);
        if (words && words !== before.get(el)) heard.push(words);
        before.set(el, words);
      }
    }).observe(document.body, { subtree: true, childList: true, characterData: true });
  };

  let paw;
  const point = async (el) => {
    if (!cfg.watch || !el?.isConnected) return;
    if (!paw) {
      paw = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      paw.setAttribute('viewBox', '0 0 32 32');
      paw.setAttribute('data-casebook-paw', '');
      paw.setAttribute('aria-hidden', 'true');
      paw.style.cssText = 'position:fixed;left:0;top:0;width:34px;height:34px;z-index:2147483647;pointer-events:none;filter:drop-shadow(0 1px 2px #0009)';
      paw.innerHTML = '<g fill="#fff" stroke="#1c1714" stroke-width="1.5"><ellipse cx="7" cy="14" rx="3" ry="4"/><ellipse cx="13" cy="8" rx="3" ry="4.2"/><ellipse cx="20" cy="8" rx="3" ry="4.2"/><ellipse cx="26" cy="14" rx="3" ry="4"/><path d="M16.5 14c4.5 0 8.5 5 8.5 9 0 3-2.5 4-4.5 4-1.5 0-2.5-.8-4-.8s-2.5.8-4 .8c-2 0-4.5-1-4.5-4 0-4 4-9 8.5-9z"/></g>';
      document.documentElement.append(paw);
    }
    el.scrollIntoView({ block: 'nearest' });
    const box = el.getBoundingClientRect();
    paw.style.transform = `translate(${Math.min(box.right, innerWidth - 20) - 14}px, ${box.top + box.height / 2 - 4}px)`;
  };

  const FOCUSABLE = 'a[href], button, input, select, textarea, summary, [tabindex], [contenteditable]:not([contenteditable=false])';
  const shown = (el) => !el.closest(':disabled, [inert]') && el.checkVisibility({ checkVisibilityCSS: true, visibilityProperty: true });

  // Chromium and WebKit refuse real focus in a sandboxed frame nobody clicked, so tests keep their own.
  let focused = null;
  const realActive = Object.getOwnPropertyDescriptor(Document.prototype, 'activeElement').get;
  const active = () => (focused?.isConnected && shown(focused) ? focused : document.body);
  Object.defineProperty(Document.prototype, 'activeElement', { configurable: true, get() { return this === document ? active() : realActive.call(this); } });
  document.hasFocus = () => true;
  const move = (to) => {
    const from = active();
    if (to === from) return;
    focused = to === document.body ? null : to;
    const tell = (el, type, bubbles, other) => el.dispatchEvent(new FocusEvent(type, { bubbles, composed: true, relatedTarget: other === document.body ? null : other }));
    if (from !== document.body) { tell(from, 'blur', false, to); tell(from, 'focusout', true, to); }
    if (focused) { tell(to, 'focus', false, from); tell(to, 'focusin', true, from); }
  };
  // Listeners on window and document are the ones a page forgets to take off.
  const listeners = [];
  const capture = (o) => Boolean(typeof o === 'object' ? o?.capture : o);
  const find = (on, type, fn, o) => listeners.findIndex((l) => l[0] === on && l[1] === type && l[2] === fn && l[3] === capture(o));
  for (const on of [window, document]) {
    const { addEventListener: add, removeEventListener: remove } = on;
    on.addEventListener = (type, fn, o) => {
      const entry = [on, type, fn, capture(o)];
      if (fn && !o?.once && find(on, type, fn, o) < 0) {
        listeners.push(entry);
        o?.signal?.addEventListener('abort', () => { const at = listeners.indexOf(entry); if (at >= 0) listeners.splice(at, 1); }, { once: true });
      }
      add.call(on, type, fn, o);
    };
    on.removeEventListener = (type, fn, o) => {
      const at = find(on, type, fn, o);
      if (at >= 0) listeners.splice(at, 1);
      remove.call(on, type, fn, o);
    };
  }

  let reads = 0;
  const measured = (proto, name) => {
    const real = Object.getOwnPropertyDescriptor(proto, name);
    if (real.get) Object.defineProperty(proto, name, { ...real, get() { reads += 1; return real.get.call(this); } });
    else proto[name] = function (...args) { reads += 1; return real.value.apply(this, args); };
  };
  for (const name of ['offsetWidth', 'offsetHeight', 'offsetTop', 'offsetLeft']) measured(HTMLElement.prototype, name);
  for (const name of ['clientWidth', 'clientHeight', 'scrollWidth', 'scrollHeight', 'scrollTop', 'scrollLeft', 'getBoundingClientRect', 'getClientRects']) measured(Element.prototype, name);
  measured(window, 'getComputedStyle');

  let hidden = false;
  Object.defineProperty(Document.prototype, 'hidden', { configurable: true, get: () => hidden });
  Object.defineProperty(Document.prototype, 'visibilityState', { configurable: true, get: () => (hidden ? 'hidden' : 'visible') });
  const seen = async (on) => {
    hidden = !on;
    clock.hide(hidden);
    document.dispatchEvent(new Event('visibilitychange'));
    await clock.settle();
  };

  for (const Kind of [HTMLElement, SVGElement]) {
    Kind.prototype.focus = function focus(options) {
      if (!this.isConnected || !this.matches(FOCUSABLE) || !shown(this)) return;
      move(this);
      if (!options?.preventScroll) this.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    };
    Kind.prototype.blur = function blur() { if (active() === this) move(document.body); };
  }
  const tabbable = () => {
    const scope = document.querySelector('dialog:modal') ?? document;
    const all = [...scope.querySelectorAll(FOCUSABLE)].filter((el) => el.tabIndex >= 0 && shown(el));
    return [...all.filter((el) => el.tabIndex > 0).sort((a, b) => a.tabIndex - b.tabIndex), ...all.filter((el) => el.tabIndex === 0)];
  };
  const fire = (el, Kind, type, init = {}) => el.dispatchEvent(new Kind(type, { bubbles: true, cancelable: true, composed: true, view: window, ...init }));
  const MOUSE = { button: 0, buttons: 1, isPrimary: true, pointerId: 1, pointerType: 'mouse' };
  const called = (el) => t.name(el) || el.textContent.trim().slice(0, 40) || el.localName;
  const down = (el) => {
    fire(el, PointerEvent, 'pointerdown', MOUSE);
    if (fire(el, MouseEvent, 'mousedown', MOUSE)) {
      const target = el.closest(FOCUSABLE);
      if (target && shown(target)) target.focus();
      else document.activeElement?.blur();
    }
  };
  // The click lands where both halves of the press agree, as in a browser.
  const up = (chain, el) => {
    fire(el, PointerEvent, 'pointerup', { ...MOUSE, buttons: 0 });
    fire(el, MouseEvent, 'mouseup', { ...MOUSE, buttons: 0 });
    const start = chain.find((n) => n.isConnected);
    const both = start && chain.slice(chain.indexOf(start)).find((n) => n.contains(el));
    if (both && !both.closest(':disabled')) fire(both, MouseEvent, 'click', { ...MOUSE, buttons: 0, detail: 1 });
  };
  const ancestors = (el) => { const out = []; for (let n = el; n; n = n.parentElement) out.push(n); return out; };
  const under = (x, y, fallback) => document.elementFromPoint(x, y) ?? fallback;
  // A press lands on the deepest element at the centre, as a finger would.
  const aim = (el) => {
    el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    const box = el.getBoundingClientRect();
    const [x, y] = [box.left + box.width / 2, box.top + box.height / 2];
    const hit = document.elementFromPoint(x, y);
    return { x, y, target: hit && el.contains(hit) ? hit : el };
  };
  const keys = (el, key, init) => {
    const go = fire(el, KeyboardEvent, 'keydown', { key, ...init });
    if (go && key === 'Tab') {
      const list = tabbable();
      const at = list.indexOf(el);
      const next = at === -1 ? list.at(init.shiftKey ? -1 : 0) : list[at + (init.shiftKey ? -1 : 1)];
      if (next) next.focus();
      else el.blur?.();
    } else if (go && key === 'Enter' && el.matches('button, a[href], summary, input:is([type=submit], [type=button], [type=reset], [type=image])')) el.click();
    else if (go && key === 'Enter' && el.matches('input') && el.form) el.form.requestSubmit();
    fire(document.activeElement ?? document.body, KeyboardEvent, 'keyup', { key, ...init });
    if (go && key === ' ' && el.matches('button, summary, input:is([type=checkbox], [type=radio], [type=submit], [type=button], [type=reset])')) el.click();
  };

  class Wrong extends Error {
    constructor(what, expected, actual) {
      super(what);
      Object.assign(this, { what, expected: plain(expected), actual: plain(actual) });
    }
  }

  const t = {
    all(role, name, within = document) {
      const found = [...within.querySelectorAll('*')].filter((el) => {
        if (getRole(el) !== role || isInaccessible(el)) return false;
        if (name === undefined) return true;
        const called = t.name(el);
        return name instanceof RegExp ? name.test(called) : called === name;
      });
      looked = found[0] ?? looked;
      return found;
    },
    get(role, name, within) {
      const [el] = t.all(role, name, within);
      if (!el) throw new Wrong(`Looking for a ${role}${name ? ` called ${name}` : ''}`, 'on the page', 'not found');
      return el;
    },
    name: (el) => computeAccessibleName(el).replace(/\s+/g, ' ').trim(),
    text: (el) => el.textContent.replace(/\s+/g, ' ').trim(),
    look: (el) => { looked = el; return el; },
    fail(what, expected, actual) { throw new Wrong(what, expected, actual); },
    async tick(ms) {
      const start = waited;
      step(`Wait ${seconds(start + ms)}`, true);
      waited = start + ms;
      await clock.tick(ms);
    },
    moving: () => clock.moving(),
    // Waits for a real frame: some native events, such as a dialog's close in Chromium, arrive with one.
    frame: () => clock.paint(),
    async click(el) {
      waited = 0;
      step(`Press ${called(el)}`);
      point(el);
      const { target } = aim(el);
      const chain = ancestors(target);
      down(target);
      up(chain, target);
      await clock.settle();
    },
    // Presses and holds; the returned function lets go wherever the pointer now is.
    async hold(el) {
      waited = 0;
      step(`Press and hold ${called(el)}`);
      point(el);
      const { x, y, target } = aim(el);
      const chain = ancestors(target);
      down(target);
      await clock.settle();
      return async () => {
        waited = 0;
        step('Let go');
        up(chain, under(x, y, target));
        await clock.settle();
      };
    },
    async type(el, text, { gap = 0 } = {}) {
      waited = 0;
      step(`Type "${text}" into ${called(el)}`);
      point(el);
      if (document.activeElement !== el) el.focus();
      for (const key of text) {
        if (fire(el, KeyboardEvent, 'keydown', { key }) && !el.readOnly && !el.disabled) {
          try { el.setRangeText(key, el.selectionStart, el.selectionEnd, 'end'); } catch { el.value += key; }
          fire(el, InputEvent, 'input', { inputType: 'insertText', data: key, cancelable: false });
        }
        fire(el, KeyboardEvent, 'keyup', { key });
        await (gap ? clock.tick(gap) : clock.settle());
      }
    },
    async clear(el) {
      waited = 0;
      step(`Clear ${called(el)}`);
      if (document.activeElement !== el) el.focus();
      el.value = '';
      fire(el, InputEvent, 'input', { inputType: 'deleteContentBackward', cancelable: false });
      await clock.settle();
    },
    async press(key, { shift = false } = {}) {
      waited = 0;
      step(`Press ${key === ' ' ? 'Space' : key}${shift ? ' with Shift' : ''}`);
      keys(document.activeElement ?? document.body, key, { shiftKey: shift });
      await clock.settle();
    },
    requests: (part = '') => (window.__casebookRequests ?? []).filter((r) => `${r.method} ${r.path}`.includes(part)).map((r) => ({ ...r })),
    agent: (kind = '') => (window.__casebookAgent ?? []).filter((call) => call.kind.startsWith(kind)).map((call) => structuredClone(call)),
    async scroll(el, top) {
      waited = 0;
      step(top === 0 ? 'Scroll up to the top' : `Scroll to ${top} px from the top`);
      point(el);
      el.scrollTop = top;
      el.dispatchEvent(new Event('scroll'));
      await clock.settle();
    },
    said: () => [...heard],
    count: () => ({ ...clock.count(), listeners: listeners.length }),
    reads: () => { const n = reads; reads = 0; return n; },
    file: (name) => cfg.files?.[name] ?? '',
    async hide() { waited = 0; step('Hide the page'); await seen(false); },
    async show() { waited = 0; step('Show the page again'); await seen(true); },
    equal(actual, expected, what) {
      waited = 0;
      step(`Check ${what}`);
      point(looked);
      if (plain(actual) !== plain(expected)) throw new Wrong(what, expected, actual);
    },
    ok(value, what, { expected = 'yes', actual = 'no' } = {}) {
      waited = 0;
      step(`Check ${what}`);
      point(looked);
      if (!value) throw new Wrong(what, expected, actual);
    },
  };

  window.__casebookTest = (test, play) => {
    delete window.__casebookTest;
    play();
    addEventListener('load', async () => {
      post('begun');
      listen();
      // Firefox can load a frame before giving it a size, and CSS animations need one.
      do await clock.settle(); while (!innerWidth);
      await clock.paint();
      post('started');
      const result = { pass: true, steps };
      try {
        await test.run(t);
      } catch (e) {
        if (e === STILL) return post('still');
        Object.assign(result, { pass: false, what: e.what ?? 'The test stopped early', expected: e.expected ?? 'no error', actual: e.actual ?? `${e.name}: ${e.message}` });
      }
      post('result', result);
    });
  };
})();
