(() => {
  const cfg = window.__casebook;
  delete window.__casebook;
  const parentWindow = window.parent;
  const realNow = performance.now.bind(performance);
  const post = (type, data) => parentWindow.postMessage({ ...data, token: cfg.token, type }, cfg.origin);

  const LOOP_MS = 1500;
  const beat = new MessageChannel();
  let turns = 0;
  let since = 0;
  let stopped = null;
  beat.port1.onmessage = () => { since = 0; stopped = null; };
  window.__casebookLoop = (where) => {
    if (stopped) throw stopped;
    if (++turns % 100) return;
    const now = realNow();
    if (!since) {
      since = now || 1;
      beat.port2.postMessage(0);
    } else if (now - since > LOOP_MS) {
      stopped = new Error(`The loop at ${where} was still going after 1.5 seconds, so it was stopped.`);
      stopped.name = 'LoopStopped';
      post('stuck', { where });
      throw stopped;
    }
  };

  const FILE = /(?:casebook-files\/|data:text\/javascript;file=)([\w.-]+)[^'"\s]*/g;
  const place = (s) => /;file=([\w.-]+)[^\s]*?:(\d+):\d+/.exec(s ?? '');
  const words = (v) => (v instanceof Error || v instanceof DOMException ? `${v.name}: ${v.message}` : String(v));
  const fault = (message, file, line) => post('error', { message: message.replace(/^Uncaught ?/, '').replace(FILE, './$1'), file, line });
  addEventListener('error', (e) => {
    if (e.error?.name === 'LoopStopped') return;
    const file = /;file=([\w.-]+)/.exec(e.filename ?? '')?.[1];
    fault(e.message.replace(/^Uncaught ?/, '') || words(e.error), file, file ? e.lineno : 0);
  });
  addEventListener('unhandledrejection', (e) => {
    const { reason } = e;
    if (reason?.name === 'AbortError' || reason?.name === 'LoopStopped') return;
    const at = place(reason?.stack);
    fault(words(reason), at?.[1], Number(at?.[2] ?? 0));
  });
  addEventListener('securitypolicyviolation', (e) => {
    const said = {
      'connect-src': `There is no network in here, so the request to ${e.blockedURI} was blocked.`,
      'form-action': 'Forms can be submitted, but they cannot send anything out of here.',
      'img-src': `Pictures from other sites are blocked: ${e.blockedURI}`,
    }[e.effectiveDirective];
    const script = e.effectiveDirective.startsWith('script-src') && (e.blockedURI === 'eval' ? 'eval is switched off here.' : `Only this challenge's own files can be loaded, not ${e.blockedURI}`);
    post('error', { message: said ?? (script || `Blocked here: ${e.blockedURI}`) });
  });

  let logs = 0;
  const show = (v) => {
    if (typeof v === 'string') return v;
    if (v instanceof Error) return `${v.name}: ${v.message}`;
    if (v instanceof Element) return v.outerHTML.slice(0, 200);
    try { return JSON.stringify(v) ?? String(v); } catch { return String(v); }
  };
  for (const level of ['log', 'info', 'warn', 'error']) {
    const original = console[level].bind(console);
    console[level] = (...args) => {
      original(...args);
      if (++logs <= 50) post('log', { level, message: args.map(show).join(' ') });
    };
  }
  window.alert = (message) => console.log(message);

  // Not max-width: 0, which is true in a frame that has no layout yet.
  const motion = (css) => css.replace(/\(\s*prefers-reduced-motion\s*(?::\s*(reduce|no-preference)\s*)?\)/gi,
    (_, value) => ((value?.toLowerCase() === 'no-preference') === !cfg.reduced ? '(min-width: 0px)' : '(min-width: 9999999px)'));
  const nativeMatch = window.matchMedia.bind(window);
  window.matchMedia = (query) => nativeMatch(motion(String(query)));
  const style = document.createElement('style');
  style.textContent = motion(cfg.css);
  document.head.append(style);

  const play = (tape) => {
    for (const [at, name, detail] of tape.push ?? []) {
      setTimeout(() => dispatchEvent(new CustomEvent(name, { detail: structuredClone(detail) })), at);
    }
  };
  window.__casebookStart = (tape, tests) => {
    delete window.__casebookStart;
    if (cfg.test) return window.__casebookTest(tests.find((t) => t.id === cfg.test), () => play(tape));
    addEventListener('message', (e) => {
      if (e.source === parentWindow && e.data?.token === cfg.token && e.data.type === 'go') play(tape);
    }, { once: true });
    addEventListener('load', () => post('ready'));
  };
  // Off screen or in a hidden tab, frames slow down without the page being at fault.
  if (cfg.longest && !cfg.test) addEventListener('load', () => {
    let last = 0;
    let most = 0;
    let seen = true;
    new IntersectionObserver(([e]) => { seen = e.isIntersecting; last = 0; }).observe(document.documentElement);
    document.addEventListener('visibilitychange', () => { last = 0; });
    const beat = (at) => {
      if (last && at - last > most) post('longest', { ms: Math.round((most = at - last)) });
      last = seen && !document.hidden ? at : 0;
      requestAnimationFrame(beat);
    };
    requestAnimationFrame(beat);
  });
  window.__casebookFrame = { cfg, post };
})();
