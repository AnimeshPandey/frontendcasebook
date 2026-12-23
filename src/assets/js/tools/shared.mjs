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
  if (bytes < 1024) return `${bytes} bytes`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export function run(tool, input) {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./worker.mjs', import.meta.url), { type: 'module' });
    worker.onmessage = (e) => {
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
