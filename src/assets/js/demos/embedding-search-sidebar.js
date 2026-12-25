import { wireToggleDemo, PRM } from './_demo-utils.js';

const DOCS = [
  { title: 'Resetting your password', tags: ['account', 'login', 'password'] },
  { title: 'Inviting teammates to a workspace', tags: ['team', 'invite', 'workspace'] },
  { title: 'Understanding billing cycles', tags: ['billing', 'invoice', 'plan'] },
  { title: 'Setting up two-factor authentication', tags: ['security', 'login', '2fa'] },
  { title: 'Exporting data to CSV', tags: ['export', 'data', 'csv'] },
  { title: 'Managing API keys', tags: ['api', 'developer', 'keys'] },
  { title: 'Customizing notification preferences', tags: ['notifications', 'settings'] },
  { title: 'Deleting your account', tags: ['account', 'delete', 'privacy'] },
];

function matchDocs(query) {
  const q = query.toLowerCase().trim();
  if (!q) return [];
  // Toy "semantic-ish" match: substring against title/tags, capped at 3.
  return DOCS.filter((d) => d.title.toLowerCase().includes(q) || d.tags.some((t) => t.includes(q))).slice(0, 3);
}

function resultsHtml(results, ms) {
  if (!results.length) {
    return `<p class="dk-fs-12 dk-faint dk-m-t6">No matches.</p>`;
  }
  const rows = results.map((d) => `<li class="dk-fs-12 dk-ink dk-p-4-0 dk-border-b">${d.title}</li>`).join('');
  return `<p class="dk-fs-11 dk-faint dk-m-6-0-4">${results.length} result(s) in ${ms}ms</p><ul class="dk-list-none dk-m-0 dk-p-0">${rows}</ul>`;
}

function renderBroken(vp) {
  vp.innerHTML = `
    <div class="dk-p-14-16">
      <p class="dk-fs-11 dk-faint dk-m-b10">✗ Every query round-trips to a server, even for this small fixed set of 8 docs.</p>
      <input class="dk-w-full dk-p-8-10 dk-r-6 dk-border dk-bg dk-ink dk-fs-13 dk-border-box" id="es-input-broken" type="text" placeholder="Search docs" aria-label="Search docs" aria-describedby="es-hint-broken" />
      <p class="dk-m-t6 dk-fs-13 dk-muted" id="es-hint-broken">Try "password" or "billing".</p>
      <div class="dk-fs-11 dk-faint dk-mt-6 dk-min-h-14" id="es-status-broken"></div>
      <div class="dk-mt-4 dk-min-h-20" id="es-results-broken"></div>
    </div>`;

  const input = vp.querySelector('#es-input-broken');
  const status = vp.querySelector('#es-status-broken');
  const results = vp.querySelector('#es-results-broken');
  let debounceTimer = null;
  let requestId = 0;

  input.addEventListener('input', () => {
    clearTimeout(debounceTimer);
    const query = input.value;
    const myId = ++requestId;
    status.textContent = query ? 'Waiting to send query…' : '';
    results.innerHTML = '';

    debounceTimer = setTimeout(() => {
      if (myId !== requestId) return;
      const start = performance.now();
      status.textContent = 'Round trip: embedding query on server, searching vector store…';
      const roundTrip = PRM ? 0 : 450 + Math.random() * 250;
      setTimeout(() => {
        if (myId !== requestId) return;
        const ms = Math.round(performance.now() - start);
        status.textContent = `Round trip complete: ${ms}ms network + server time`;
        results.innerHTML = resultsHtml(matchDocs(query), ms);
      }, roundTrip);
    }, PRM ? 0 : 250);
  });
}

function renderFixed(vp) {
  vp.innerHTML = `
    <div class="dk-p-14-16">
      <p class="dk-fs-11 dk-faint dk-m-b10">✓ Model + doc vectors load once, then every query runs locally with zero network calls.</p>
      <div id="es-load-fixed">
        <div class="dk-h-8 dk-r-4 dk-bg-surface-2 dk-overflow-hidden dk-mb-8">
          <div class="dk-h-full dk-w-0pct dk-bg-accent dk-transition-width-120ms-linear" id="es-load-bar"></div>
        </div>
        <p class="dk-fs-12 dk-muted dk-m-0" id="es-load-status">Loading embedding model (≈25MB, quantized)…</p>
      </div>
      <div id="es-search-fixed" hidden>
        <input class="dk-w-full dk-p-8-10 dk-r-6 dk-border dk-bg dk-ink dk-fs-13 dk-border-box" id="es-input-fixed" type="text" placeholder="Search docs" aria-label="Search docs" aria-describedby="es-hint-fixed" />
      <p class="dk-m-t6 dk-fs-13 dk-muted" id="es-hint-fixed">Try "password" or "billing".</p>
        <div class="dk-fs-11 dk-faint dk-mt-6 dk-min-h-14" id="es-status-fixed"></div>
        <div class="dk-mt-4 dk-min-h-20" id="es-results-fixed"></div>
      </div>
    </div>`;

  const loadWrap = vp.querySelector('#es-load-fixed');
  const bar = vp.querySelector('#es-load-bar');
  const loadStatus = vp.querySelector('#es-load-status');
  const searchWrap = vp.querySelector('#es-search-fixed');

  let pct = 0;
  const loadDuration = PRM ? 0 : 1800;
  const step = PRM ? 100 : 40;
  const increment = 100 / (loadDuration / step || 1);

  function finishLoad() {
    loadStatus.textContent = 'Model loaded: searching locally now.';
    setTimeout(() => {
      loadWrap.hidden = true;
      searchWrap.hidden = false;
      wireSearch();
    }, PRM ? 0 : 300);
  }

  if (PRM) {
    bar.style.width = '100%';
    finishLoad();
  } else {
    const timer = setInterval(() => {
      pct = Math.min(100, pct + increment);
      bar.style.width = pct + '%';
      if (pct >= 100) {
        clearInterval(timer);
        finishLoad();
      }
    }, step);
  }

  function wireSearch() {
    const input = vp.querySelector('#es-input-fixed');
    const status = vp.querySelector('#es-status-fixed');
    const results = vp.querySelector('#es-results-fixed');

    input.addEventListener('input', () => {
      const query = input.value;
      const start = performance.now();
      if (!query) {
        status.textContent = '';
        results.innerHTML = '';
        return;
      }
      const found = matchDocs(query);
      const ms = Math.max(1, Math.round(performance.now() - start));
      status.textContent = `Local search complete: ${ms}ms, no network call`;
      results.innerHTML = resultsHtml(found, ms);
    });
  }
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken,
    renderFixed,
  });
}
