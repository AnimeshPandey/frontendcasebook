import { wireToggleDemo } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'min-height:40px;padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';

const files = (v) => ({ html: `index.html (v${v})`, app: `app.v${v}.js`, chunk: `settings-chunk.v${v}.js` });

function setup(vp, mode) {
  const server = { v: 1, files: new Set(Object.values(files(1))) };
  // The reader visited v1 once and never opened Settings.
  const cache = new Map([['/', files(1).html], [files(1).app, files(1).app]]);
  let online = true;

  vp.innerHTML = `
    <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;">
      <button type="button" data-deploy style="${BTN}font-weight:600;">Deploy a new version</button>
      <button type="button" data-open style="${BTN}">Open the app</button>
      <label style="display:flex;gap:6px;align-items:center;font-size:13px;color:var(--casebook-ink);min-height:40px;"><input type="checkbox" data-offline style="width:18px;height:18px;"> Offline</label>
    </div>
    <p data-server style="margin:8px 0 0;font-size:12.5px;color:var(--casebook-ink-muted);"></p>
    <ol data-log style="margin:6px 0 0;padding-left:20px;font-size:12.5px;line-height:1.6;color:var(--casebook-ink);min-height:60px;"></ol>
    <div data-screen style="margin-top:8px;padding:12px;border:1px solid var(--casebook-border);border-radius:10px;background:var(--casebook-bg);font-size:13px;color:var(--casebook-ink);min-height:44px;">The app hasn't been opened yet.</div>`;

  const $ = (s) => vp.querySelector(s);
  const paintServer = () => { $('[data-server]').textContent = `Server is on v${server.v}. Files on the server: ${[...server.files].join(', ')}.`; };
  const log = (text, good) => $('[data-log]').insertAdjacentHTML('beforeend', `<li style="color:${good === false ? BAD : 'inherit'};">${text}</li>`);

  const network = (name) => {
    if (!online) return { ok: false, why: 'offline' };
    return server.files.has(name) ? { ok: true, body: name } : { ok: false, why: '404' };
  };
  const cacheFirst = (key, name) => {
    if (cache.has(key)) { log(`${name}: from the cache`); return cache.get(key); }
    const r = network(name);
    if (!r.ok) { log(`${name}: ${r.why}`, false); return null; }
    cache.set(key, r.body);
    log(`${name}: from the network, then cached`);
    return r.body;
  };
  const networkFirst = (key, name) => {
    const r = network(name);
    if (r.ok) { cache.set(key, r.body); log(`${name}: from the network`); return r.body; }
    if (cache.has(key)) { log(`${name}: ${r.why}, so the cached ${cache.get(key)}`); return cache.get(key); }
    log(`${name}: ${r.why} and nothing cached`, false);
    return null;
  };

  $('[data-deploy]').addEventListener('click', () => {
    server.v++;
    server.files = new Set(Object.values(files(server.v)));
    paintServer();
    $('[data-log]').innerHTML = '';
    log(`Deployed v${server.v}. The previous release's files were deleted.`);
  });
  $('[data-offline]').addEventListener('change', (e) => { online = !e.target.checked; });

  $('[data-open]').addEventListener('click', () => {
    $('[data-log]').innerHTML = '';
    const page = mode === 'broken' ? cacheFirst('/', files(server.v).html) : networkFirst('/', files(server.v).html);
    if (!page) { $('[data-screen]').innerHTML = `<strong style="color:${BAD};">This site can't be reached.</strong>`; return; }
    const v = Number(page.match(/v(\d+)/)[1]);
    const want = files(v);
    const app = cacheFirst(want.app, want.app);
    const chunk = app && cacheFirst(want.chunk, want.chunk);
    if (!app || !chunk) {
      $('[data-screen]').innerHTML = `<strong style="color:${BAD};">Blank screen.</strong> Loading chunk ${want.chunk} failed.`;
      return;
    }
    const fresh = v === server.v;
    $('[data-screen]').innerHTML = `<strong style="color:${fresh ? OK : BAD};">App v${v} running${fresh ? '' : `, but the server is on v${server.v}`}.</strong> Settings opened.`;
  });
  paintServer();
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
