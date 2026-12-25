import { wireToggleDemo } from './_demo-utils.js';

const files = (v) => ({ html: `index.html (v${v})`, app: `app.v${v}.js`, chunk: `settings-chunk.v${v}.js` });

function setup(vp, mode) {
  const server = { v: 1, files: new Set(Object.values(files(1))) };
  // The reader visited v1 once and never opened Settings.
  const cache = new Map([['/', files(1).html], [files(1).app, files(1).app]]);
  let online = true;

  vp.innerHTML = `
    <div class="dk-flex dk-wrap dk-gap-8 dk-items-center">
      <button class="dk-btn" type="button" data-deploy>Deploy a new version</button>
      <button class="dk-btn" type="button" data-open>Open the app</button>
      <label class="dk-flex dk-gap-6 dk-items-center dk-fs-13 dk-ink" style="min-height:40px;"><input class="dk-w-18 dk-h-18" type="checkbox" data-offline> Offline</label>
    </div>
    <p class="dk-m-t8 dk-fs-12-5 dk-muted" data-server></p>
    <ol class="dk-m-t6 dk-pl-20 dk-fs-12-5 dk-lh-16 dk-ink dk-min-h-60" data-log></ol>
    <div class="dk-mt-8 dk-p-12 dk-border dk-r-10 dk-bg dk-fs-13 dk-ink dk-min-h-44" data-screen>The app hasn't been opened yet.</div>`;

  const $ = (s) => vp.querySelector(s);
  const paintServer = () => { $('[data-server]').textContent = `Server is on v${server.v}. Files on the server: ${[...server.files].join(', ')}.`; };
  const log = (text, good) => $('[data-log]').insertAdjacentHTML('beforeend', `<li class="${good === false ? 'dk-bad' : 'dk-c-inherit'}">${text}</li>`);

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
    if (!page) { $('[data-screen]').innerHTML = `<strong class="dk-bad">This site can't be reached.</strong>`; return; }
    const v = Number(page.match(/v(\d+)/)[1]);
    const want = files(v);
    const app = cacheFirst(want.app, want.app);
    const chunk = app && cacheFirst(want.chunk, want.chunk);
    if (!app || !chunk) {
      $('[data-screen]').innerHTML = `<strong class="dk-bad">Blank screen.</strong> Loading chunk ${want.chunk} failed.`;
      return;
    }
    const fresh = v === server.v;
    $('[data-screen]').innerHTML = `<strong class="${fresh ? 'dk-ok' : 'dk-bad'}">App v${v} running${fresh ? '' : `, but the server is on v${server.v}`}.</strong> Settings opened.`;
  });
  paintServer();
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
