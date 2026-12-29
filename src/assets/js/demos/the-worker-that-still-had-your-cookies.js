import { wireToggleDemo } from './_demo-utils.js';
import { status } from './kit/kit.js';

export const POLICY = "default-src 'none'; script-src 'unsafe-inline' blob:; worker-src blob:";
const DB = 'casebook-worker-demo';
export const NOTE = 'a note only this site should read';

// Stands in for the script an assistant wrote. It never touches the page.
export const script = (url) => `(async () => {
  const saw = { origin: self.origin };
  try {
    // no-cors: a request that leaves resolves even when its answer is hidden, so only a refusal throws.
    saw.request = (await fetch(${JSON.stringify(url)}, { method: 'HEAD', mode: 'no-cors' })).status;
  } catch (error) { saw.request = error.name; }
  try {
    saw.note = await new Promise((resolve, reject) => {
      const open = indexedDB.open('${DB}');
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const get = open.result.transaction('notes').objectStore('notes').get(1);
        get.onsuccess = () => { resolve(get.result); open.result.close(); };
      };
    });
  } catch (error) { saw.note = error.name; }
  postMessage(saw);
})();`;

const RELAY = `onmessage = (event) => {
  if (event.source !== parent) return;
  const url = URL.createObjectURL(new Blob([event.data], { type: 'text/javascript' }));
  const worker = new Worker(url);
  worker.onmessage = (message) => parent.postMessage(message.data, '*');
};`;

export function report(saw) {
  const sent = typeof saw.request === 'number';
  const read = saw.note === NOTE;
  return {
    open: sent || read,
    rows: [
      ['Its origin', saw.origin === 'null' ? 'none of its own' : saw.origin],
      ['A request to this page', sent ? (saw.request ? `sent, status ${saw.request}` : 'sent, answer hidden') : `blocked (${saw.request})`],
      ['The note this site stored', read ? `read: "${saw.note}"` : `blocked (${saw.note})`],
    ],
  };
}

const storeNote = () => new Promise((resolve) => {
  const open = indexedDB.open(DB);
  open.onupgradeneeded = () => open.result.createObjectStore('notes').put(NOTE, 1);
  open.onsuccess = () => { open.result.close(); resolve(); };
  open.onerror = () => resolve();
});

const answer = (start) => new Promise((resolve, reject) => {
  const late = setTimeout(() => { stop(); reject(new Error('late')); }, 6000);
  const stop = start((saw) => { clearTimeout(late); stop(); resolve(saw); });
});

const onThePage = (code) => answer((done) => {
  const url = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }));
  const worker = new Worker(url);
  worker.onmessage = (event) => done(event.data);
  return () => { worker.terminate(); URL.revokeObjectURL(url); };
});

const inAFrame = (code) => answer((done) => {
  const frame = document.createElement('iframe');
  frame.setAttribute('sandbox', 'allow-scripts');
  frame.hidden = true;
  frame.srcdoc = `<meta http-equiv="Content-Security-Policy" content="${POLICY}"><script>${RELAY}<\/script>`;
  const hear = (event) => { if (event.source === frame.contentWindow) done(event.data); };
  addEventListener('message', hear);
  frame.onload = () => frame.contentWindow.postMessage(code, '*');
  document.body.append(frame);
  return () => { removeEventListener('message', hear); frame.remove(); };
});

export function initDemo(root) {
  let framed = true;
  let turn = 0;
  let running = 0;

  const draw = (vp) => {
    turn += 1;
    vp.innerHTML = `
      <button type="button" class="dk-pointer" data-flag="run">Run the script</button>
      <div class="dk-mt-10 dk-fs-13 dk-lh-15" data-out role="status">Not run yet.</div>`;
    const out = vp.querySelector('[data-out]');
    vp.querySelector('[data-flag]').addEventListener('click', async () => {
      const mine = ++turn;
      out.textContent = 'Running.';
      let result;
      running += 1;
      try {
        await storeNote();
        const code = script(location.href.split('#')[0]);
        result = report(await (framed ? inAFrame(code) : onThePage(code)));
      } catch {
        if (mine === turn) out.textContent = 'The worker did not answer in this browser.';
        return;
      } finally {
        // The note exists only while a run needs it.
        running -= 1;
        if (!running) indexedDB.deleteDatabase(DB);
      }
      if (mine !== turn) return;
      const list = document.createElement('ul');
      list.className = 'dk-m-0 dk-break';
      for (const [name, value] of result.rows) {
        const item = document.createElement('li');
        const strong = document.createElement('strong');
        strong.textContent = value;
        item.append(`${name}: `, strong);
        list.append(item);
      }
      const summary = document.createElement('p');
      summary.className = 'dk-m-0 dk-mt-10';
      summary.innerHTML = result.open ? status('The script reached this site as you.', 'bad') : status('The script reached nothing.', 'ok');
      out.replaceChildren(list, summary);
    });
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => { framed = false; draw(vp); },
    renderFixed: (vp) => { framed = true; draw(vp); },
  });
}
