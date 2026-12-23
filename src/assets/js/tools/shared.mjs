export function fill(el, ...kids) {
  el.replaceChildren(...kids.flat(Infinity).filter((kid) => kid != null && kid !== false && kid !== '' && kid !== 0));
  return el;
}

export function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  return fill(el, ...kids);
}

export function caseMap(root) {
  const el = root.querySelector('[data-cases]');
  return el ? JSON.parse(el.textContent) : {};
}

export function caseLine(map, id) {
  const c = map[id];
  return c
    ? h('p', { class: 'tool-case' }, 'Case: ', h('a', { href: c.url }, c.title))
    : h('p', { class: 'tool-case tool-case--none' }, 'No case covers this one yet.');
}

export function size(bytes) {
  if (bytes < 1024) return `${bytes} ${bytes === 1 ? 'byte' : 'bytes'}`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  if (bytes < 1024 ** 3) return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  return `${(bytes / 1024 ** 3).toLocaleString('en-GB', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} GB`;
}

export function run(tool, input, onProgress) {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./worker.mjs', import.meta.url), { type: 'module' });
    worker.onmessage = (e) => {
      if (e.data.progress) return onProgress && onProgress(e.data.progress);
      worker.terminate();
      if (e.data.ok) resolve(e.data.result);
      else reject(new Error(e.data.error));
    };
    worker.onerror = (e) => {
      worker.terminate();
      reject(new Error(e.message || 'The reader could not start in this browser.'));
    };
    worker.postMessage({ tool, input });
  });
}

export function intake(root, onInput) {
  const zone = root.querySelector('[data-drop]');
  const file = root.querySelector('[data-file]');
  const paste = root.querySelector('[data-paste]');
  const status = root.querySelector('[data-status]');
  const say = (text, bad) => {
    status.textContent = text;
    status.classList.toggle('tool-status--bad', Boolean(bad));
  };
  const take = async (input, name) => {
    say(`Reading ${name}${typeof input === 'string' ? '' : `, ${size(input.size)}`}…`);
    try {
      say(await onInput(input, name));
    } catch (e) {
      root.querySelector('[data-out]').hidden = true;
      say(`Could not read ${name}: ${e.message}`, true);
    }
  };
  file.addEventListener('change', () => file.files[0] && take(file.files[0], file.files[0].name));
  zone.addEventListener('dragover', (e) => {
    e.preventDefault();
    zone.classList.add('is-over');
  });
  zone.addEventListener('dragleave', () => zone.classList.remove('is-over'));
  zone.addEventListener('drop', (e) => {
    e.preventDefault();
    zone.classList.remove('is-over');
    const f = e.dataTransfer.files[0];
    if (f) take(f, f.name);
  });
  // A file dropped beside the zone would otherwise open in the tab and lose the page.
  for (const type of ['dragover', 'drop']) window.addEventListener(type, (e) => e.preventDefault());
  root.querySelector('[data-read]').addEventListener('click', () => {
    if (paste.value.trim()) take(paste.value, 'the pasted text');
    else say('Paste a report into the box first.', true);
  });
  for (const btn of root.querySelectorAll('[data-sample]')) {
    btn.addEventListener('click', async () => {
      const res = await fetch(btn.dataset.sample);
      take(await res.blob(), btn.dataset.name);
    });
  }
}

// Draws only the rows in view; every row must render at the same height.
export function virtualList(box, render) {
  const inner = h('div', { class: 'tool-vlist__inner', role: 'list' });
  box.replaceChildren(inner);
  let count = 0;
  let rowH = 0;
  let queued = false;
  const focusRow = (i) => inner.querySelector(`[data-i="${i}"] button`)?.focus({ preventScroll: true });
  const draw = () => {
    queued = false;
    const had = inner.contains(document.activeElement) ? document.activeElement.closest('[data-i]')?.dataset.i : null;
    if (!count) {
      inner.replaceChildren();
      inner.style.height = '0px';
      return;
    }
    if (!rowH) {
      const probe = inner.firstElementChild || inner.appendChild(render(0));
      rowH = probe.getBoundingClientRect().height || 56;
    }
    inner.style.height = `${count * rowH}px`;
    const first = Math.max(0, Math.floor(box.scrollTop / rowH) - 5);
    const last = Math.min(count, Math.ceil((box.scrollTop + box.clientHeight) / rowH) + 5);
    const rows = [];
    for (let i = first; i < last; i++) {
      const row = render(i);
      Object.assign(row.dataset, { i });
      row.setAttribute('role', 'listitem');
      row.setAttribute('aria-setsize', count);
      row.setAttribute('aria-posinset', i + 1);
      row.style.transform = `translateY(${i * rowH}px)`;
      rows.push(row);
    }
    inner.replaceChildren(...rows);
    if (had != null) focusRow(had);
  };
  const queue = () => {
    if (!queued) requestAnimationFrame(draw);
    queued = true;
  };
  box.addEventListener('scroll', queue, { passive: true });
  box.addEventListener('keydown', (e) => {
    const cur = e.target.closest('[data-i]');
    const step = { ArrowDown: 1, ArrowUp: -1, PageDown: 10, PageUp: -10, Home: -Infinity, End: Infinity }[e.key];
    if (!cur || step === undefined) return;
    e.preventDefault();
    if (!rowH) draw();
    const j = Math.max(0, Math.min(count - 1, Number(cur.dataset.i) + step));
    if (j * rowH < box.scrollTop) box.scrollTop = j * rowH;
    else if ((j + 1) * rowH > box.scrollTop + box.clientHeight) box.scrollTop = (j + 1) * rowH - box.clientHeight;
    draw();
    focusRow(j);
  });
  let width = 0;
  new ResizeObserver(([e]) => {
    if (e.contentRect.width === width) return;
    width = e.contentRect.width;
    rowH = 0;
    queue();
  }).observe(box);
  return {
    set(n) {
      count = n;
      box.scrollTop = 0;
      draw();
    },
  };
}

export function sandbox({ html, css = '', probe, arg = {}, width, height = 420, title, scripts = [] }) {
  const nonce = [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
  const doc = new DOMParser().parseFromString(html, 'text/html');
  doc.querySelectorAll('script, meta, base, link, iframe, frame, frameset, object, embed, portal').forEach((el) => el.remove());
  const head = [...doc.head.querySelectorAll('style')].map((s) => s.outerHTML).join('');
  const frame = h('iframe', { class: 'tool-preview', sandbox: 'allow-scripts', title, width, height, referrerpolicy: 'no-referrer', loading: 'eager' });
  // No network and no script but the probe inside the frame; rAF would stall off-screen.
  const csp = `default-src 'none'; script-src 'nonce-${nonce}'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:`;
  const run = `addEventListener('click', (e) => e.preventDefault(), true);
addEventListener('load', () => { let out; try { out = { ok: (${probe})(${JSON.stringify(arg).replace(/</g, '\\u003c')}) }; } catch (e) { out = { error: String(e.message) }; } parent.postMessage({ probe: out }, '*'); });`;
  const own = scripts.map((s) => `<script nonce="${nonce}">${s.replace(/<\/script/gi, '<\\/script')}</script>`).join('');
  frame.srcdoc = `<!doctype html><html lang="en"><head><meta http-equiv="Content-Security-Policy" content="${csp}"><meta name="viewport" content="width=device-width, initial-scale=1"><style>${css.replace(/<\/style/gi, '<\\/style')}</style>${head}</head><body>${doc.body.innerHTML}${own}<script nonce="${nonce}">${run}</script></body></html>`;
  const done = new Promise((resolve, reject) => {
    const stop = () => {
      clearTimeout(timer);
      removeEventListener('message', on);
    };
    const on = (e) => {
      if (e.source !== frame.contentWindow || !e.data?.probe) return;
      stop();
      if (e.data.probe.error) reject(new Error(`the preview could not be measured (${e.data.probe.error}).`));
      else resolve(e.data.probe.ok);
    };
    const timer = setTimeout(() => {
      stop();
      reject(new Error('the preview did not finish within 15 seconds.'));
    }, 15000);
    addEventListener('message', on);
  });
  return { frame, done };
}
