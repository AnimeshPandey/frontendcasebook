import { describe, it } from 'node:test';
import { RuleTester } from 'eslint';
import plugin from '../index.js';

RuleTester.describe = describe;
RuleTester.it = it;
RuleTester.itOnly = it.only;

const tester = new RuleTester({ languageOptions: { ecmaVersion: 'latest', sourceType: 'module', parserOptions: { ecmaFeatures: { jsx: true } } } });
const run = (name, tests) => tester.run(name, plugin.rules[name], tests);

// Invalid cases quote each case's broken code; valid cases quote its fix and the exceptions it allows.
run('no-token-in-local-storage', {
  valid: [
    "let tokens = null; // in memory only",
    "sessionStorage.setItem('pkce', JSON.stringify({ verifier, state }));",
    "localStorage.setItem('theme', 'dark');",
    'localStorage.setItem(key, value);',
  ],
  invalid: [
    { code: "localStorage.setItem('refresh_token', tokens.refresh);", errors: [{ messageId: 'token' }] },
    { code: 'window.localStorage.setItem(`accessToken`, t);', errors: [{ messageId: 'token' }] },
    { code: 'localStorage.jwt = res.jwt;', errors: [{ messageId: 'token' }] },
    { code: "localStorage['id_token'] = t;", errors: [{ messageId: 'token' }] },
  ],
});

run('fetch-in-effect-needs-cleanup', {
  valid: [
    `useEffect(() => {
      const controller = new AbortController();
      const { signal } = controller;
      (async () => {
        const res = await fetch(\`/api/data?id=\${id}\`, { signal });
        setData(await res.json());
      })();
      return () => controller.abort(); // cleanup = cancel
    }, [id]);`,
    `useEffect(() => {
      let ignore = false;
      fetch(url).then((r) => r.json()).then((d) => { if (!ignore) setData(d); });
      return () => { ignore = true; };
    }, [url]);`,
    "useEffect(() => { fetch('/api/save', { method: 'POST', body }); }, [body]);",
    "function load() { fetch('/api/data'); }",
    "button.addEventListener('click', () => fetch('/api/data'));",
  ],
  invalid: [
    {
      code: `// ✗ All three bugs live here
useEffect(() => {
  fetch(\`/api/data?id=\${id}\`)
    .then(r => r.json())
    .then(data => setData(data)); // no cleanup, no abort
}, [id]);`,
      errors: [{ messageId: 'cleanup' }],
    },
    { code: 'React.useEffect(() => { (async () => { const r = await window.fetch(url, { method: "GET" }); })(); }, [url]);', errors: [{ messageId: 'cleanup' }] },
    { code: 'useLayoutEffect(() => fetch(url), [url]);', errors: [{ messageId: 'cleanup' }] },
  ],
});

run('img-needs-dimensions', {
  valid: [
    '<img src="tram.jpg" width="1200" height="800" />',
    '<img src={src} style={{ aspectRatio: "1", objectFit: "cover" }} alt="" />',
    '<img {...props} />',
    '<Image src={src} />',
  ],
  invalid: [
    { code: '<img data-hero alt="" style={{ height: "auto" }} />', errors: [{ messageId: 'dimensions' }] },
    { code: '<img src="tram.jpg" width="1200" />', errors: [{ messageId: 'dimensions' }] },
  ],
});

run('no-index-key', {
  valid: [
    '<ul>{todos.map((todo) => <TodoItem key={todo.id} todo={todo} />)}</ul>',
    '<ul>{todos.map((todo, index) => <TodoItem key={`${todo.id}-${index}`} todo={todo} />)}</ul>',
    '<Profile key={userId} />',
    '<Step key={currentStep} />',
  ],
  invalid: [
    {
      code: `<ul>{todos.map((todo, index) => (
  <TodoItem key={index} todo={todo} />
))}</ul>`,
      errors: [{ messageId: 'index' }],
    },
    { code: '<ul>{rows.map((row, i) => <Row key={"row-" + i} row={row} />)}</ul>', errors: [{ messageId: 'index' }] },
    { code: '<ul>{rows.map((row, i) => <Row key={String(i)} row={row} />)}</ul>', errors: [{ messageId: 'index' }] },
    { code: '<ul>{rows.map((row) => <Row key={Math.random()} row={row} />)}</ul>', errors: [{ messageId: 'random' }] },
    { code: '<ul>{rows.map((row) => <Row key={Date.now()} row={row} />)}</ul>', errors: [{ messageId: 'random' }] },
  ],
});

run('message-listener-checks-origin', {
  valid: [
    `window.addEventListener('message', (event) => {
      if (event.origin !== HELP_ORIGIN) return;
      if (event.source !== helpFrame.contentWindow) return;
    });`,
    "window.addEventListener('message', ({ origin, data }) => { if (origin !== HELP_ORIGIN) return; use(data); });",
    "port.addEventListener('message', (e) => use(e.data));",
    "self.addEventListener('message', (e) => use(e.data));",
    "window.addEventListener('message', onMessage);",
    `window.addEventListener('message', (e) => {
      if (e.data !== SIGNAL) return;
      const sink = Object.keys(frames).find((k) => frames[k].contentWindow === e.source);
      if (!sink) return;
    });`,
  ],
  invalid: [
    {
      code: `// Broken: acts on any window's message
window.addEventListener('message', (event) => {
  const msg = event.data;
  if (msg.type === 'resize') widget.style.height = msg.height + 'px';
  if (msg.type === 'navigate') location.href = msg.url;
  if (msg.type === 'greet') banner.innerHTML = \`Hi \${msg.name}\`;
});`,
      errors: [{ messageId: 'missing' }],
    },
    { code: "window.addEventListener('message', (e) => { if (!e.origin.includes('northwind')) return; go(e.data); });", errors: [{ messageId: 'loose', data: { method: 'includes' } }] },
    { code: "window.addEventListener('message', (e) => { if (!e.origin.endsWith('northwind.com')) return; });", errors: [{ messageId: 'loose' }] },
    { code: 'window.onmessage = function (e) { run(e.data); };', errors: [{ messageId: 'missing' }] },
  ],
});

run('no-html-from-data', {
  valid: [
    `const who = document.createElement('b');
who.textContent = name;
preview.replaceChildren(who, ' wrote: ', comment);`,
    'preview.innerHTML = DOMPurify.sanitize(ticketBodyHtml);',
    'el.innerHTML = `<p class="empty">Nothing yet.</p>`;',
    "el.innerHTML = '';",
    '<div dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(html) }} />',
    "why.innerHTML = (i === q.answer ? 'Right. ' : 'Not quite. ') + esc(q.why);",
    'row.innerHTML = `<td>${escapeHtml(user.name)}</td><td>${3}</td>`;',
  ],
  invalid: [
    {
      code: `// Broken: the browser parses the user's text as HTML
preview.innerHTML = \`<b>\${name}</b> wrote: \${comment}\`;`,
      errors: [{ messageId: 'sink', data: { sink: 'innerHTML' } }],
    },
    { code: 'preview.innerHTML = name;', errors: [{ messageId: 'sink' }] },
    { code: 'row.innerHTML = `<td>${esc(user.name)}</td><td>${user.bio}</td>`;', errors: [{ messageId: 'sink' }] },
    { code: "host.innerHTML = '<p>' + esc(a) + b + '</p>';", errors: [{ messageId: 'sink' }] },
    { code: "list.insertAdjacentHTML('beforeend', row);", errors: [{ messageId: 'sink', data: { sink: 'insertAdjacentHTML' } }] },
    { code: 'document.write(ad);', errors: [{ messageId: 'sink', data: { sink: 'document.write' } }] },
    { code: '<div dangerouslySetInnerHTML={{ __html: comment.body }} />', errors: [{ messageId: 'sink', data: { sink: 'dangerouslySetInnerHTML' } }] },
  ],
});

run('passive-touch-listener', {
  valid: [
    "feed.addEventListener('touchstart', () => { lastTouch = performance.now(); }, { passive: true });",
    "map.addEventListener('wheel', zoom, { passive: false });",
    "window.addEventListener('wheel', onWheel);",
    "document.body.addEventListener('touchmove', onMove);",
    "feed.addEventListener('scroll', onScroll);",
    "feed.addEventListener('touchstart', onTouch, options);",
  ],
  invalid: [
    {
      code: `// before: every swipe and wheel turn waits for recordVisible to finish
feed.addEventListener('touchstart', recordVisible);
feed.addEventListener('wheel', recordVisible);`,
      errors: [{ messageId: 'passive', data: { type: 'touchstart' } }, { messageId: 'passive', data: { type: 'wheel' } }],
    },
    { code: "panel.addEventListener('touchmove', onMove, false);", errors: [{ messageId: 'passive' }] },
    { code: "panel.addEventListener('touchmove', onMove, { capture: true });", errors: [{ messageId: 'passive' }] },
  ],
});

run('context-value-memo', {
  valid: [
    `function ThemeProvider({ children }) {
      const value = useMemo(() => ({ theme, setTheme }), [theme]);
      return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
    }`,
    'const DEFAULTS = { theme: "light" }; const App = () => <ThemeContext.Provider value={DEFAULTS}><Page /></ThemeContext.Provider>;',
    '<Select value={{ id: 1 }} />',
  ],
  invalid: [
    {
      code: `function AppProvider({ children }) {
  const value = { user, setUser, theme, setTheme, notifications, setNotifications };
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}`,
      errors: [{ messageId: 'fresh' }],
    },
    { code: 'const P = ({ children }) => <ThemeContext.Provider value={{ theme, setTheme }}>{children}</ThemeContext.Provider>;', errors: [{ messageId: 'fresh' }] },
    { code: 'const P = ({ children }) => <ThemeContext value={{ theme, setTheme }}>{children}</ThemeContext>;', errors: [{ messageId: 'fresh' }] },
  ],
});
