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
    if (cfg.watch) post('step', { index: steps.length - 1, label, clock: clock.now() });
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
    said: () => [...heard],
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
      listen();
      // Firefox can load a frame before giving it a size, and CSS animations need one.
      do await clock.settle(); while (!innerWidth);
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
