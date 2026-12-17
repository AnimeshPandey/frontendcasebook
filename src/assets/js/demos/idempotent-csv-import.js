import { wireToggleDemo } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'min-height:40px;padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const ROWS = 1000;
const BATCH = 100;
const DROP_AT = 6;

export function makeFile() {
  const lines = ['name,email'];
  for (let i = 1; i <= ROWS; i++) lines.push(i % 50 === 0 ? `"Lee, Person ${i}",person${i}.example.com` : `"Lee, Person ${i}",person${i}@example.com`);
  return lines.join('\n');
}

export function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) { if (ch !== '"') cell += ch; else if (text[i + 1] === '"') { cell += '"'; i++; } else quoted = false; }
    else if (ch === '"') quoted = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
    else if (ch !== '\r') cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

// FNV-1a. A real importer would hash the file with crypto.subtle.digest('SHA-256').
export function fileKey(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193) >>> 0;
  return h.toString(16).padStart(8, '0');
}

export function createServer() {
  const contacts = [];
  const answered = new Map();
  return {
    contacts,
    save(rows, key) {
      if (key && answered.has(key)) return answered.get(key);
      contacts.push(...rows);
      const result = { saved: rows.length };
      if (key) answered.set(key, result);
      return result;
    },
  };
}

// One pass over the file. dropAt: the batch whose answer never arrives, after the server saved it.
export function upload(server, rows, { key, dropAt } = {}) {
  for (let b = 0; b * BATCH < rows.length; b++) {
    server.save(rows.slice(b * BATCH, (b + 1) * BATCH), key ? `${key}:${b}` : undefined);
    if (b + 1 === dropAt) return b;
  }
  return Math.ceil(rows.length / BATCH);
}

export function importTwice(fixed) {
  const text = makeFile();
  const rows = parseCsv(text).slice(1);
  const bad = rows.map((r, i) => ({ line: i + 2, email: r[1] })).filter((r) => !/^[^@\s]+@[^@\s]+$/.test(r.email));
  const send = fixed ? rows.filter((r) => r[1].includes('@')) : rows;
  const key = fixed ? fileKey(text) : undefined;
  const server = createServer();
  const confirmed = upload(server, send, { key, dropAt: DROP_AT });
  const afterFirst = server.contacts.length;
  upload(server, send, { key });
  const unique = new Set(server.contacts.map((r) => r[1])).size;
  return { bad, key, confirmed: confirmed * BATCH, afterFirst, total: server.contacts.length, twice: server.contacts.length - unique, badSaved: server.contacts.filter((r) => !r[1].includes('@')).length };
}

const n = (v) => v.toLocaleString('en');

function setup(vp, mode) {
  const fixed = mode === 'fixed';
  vp.innerHTML = `
    <p style="margin:0;font-size:13px;">A file of ${n(ROWS)} contacts, ${ROWS / 50} of them with a broken email address, goes up in batches of ${BATCH}. The train enters a tunnel after batch ${DROP_AT}: the server saved it, but its answer never arrived. ${fixed ? 'The page checked the file before sending anything, and each batch carries a key made from the file and the batch number.' : 'The page shows an error, so the person imports the file again.'}</p>
    <button type="button" data-run style="${BTN}font-weight:600;margin-top:8px;">Import, lose the connection, import again</button>
    <div data-out role="status" style="margin-top:8px;font-size:13px;line-height:1.6;"></div>`;
  vp.querySelector('[data-run]').addEventListener('click', () => {
    const r = importTwice(fixed);
    const li = (k, v, c) => `<li style="display:flex;justify-content:space-between;gap:12px;"><span>${k}</span><strong style="${c ? `color:${c};` : ''}">${v}</strong></li>`;
    vp.querySelector('[data-out]').innerHTML = `
      <ul role="list" style="list-style:none;margin:0;padding:0;display:grid;gap:2px;">
        ${fixed ? li('Bad rows found before sending', n(r.bad.length)) : ''}
        ${li('Page thinks it saved, first try', n(r.confirmed))}
        ${li('Server really saved, first try', n(r.afterFirst))}
        ${li('Contacts after the second import', n(r.total), r.twice ? BAD : OK)}
        ${li('Saved twice', n(r.twice), r.twice ? BAD : OK)}
        ${fixed ? '' : li('Saved with a broken email', n(r.badSaved), BAD)}
      </ul>
      <p style="margin:8px 0 0;">${fixed
        ? `<strong style="color:${OK};">Every good row is there once.</strong> On the second try the server recognised the first ${DROP_AT} keys, such as <code>${r.key}:0</code>, and answered without saving again. The bad rows start at line ${r.bad[0].line}, and the person can download them, fix them and import only those.`
        : `<strong style="color:${BAD};">${n(r.twice)} contacts are in there twice.</strong> Nobody did anything odd: the page said it failed, so they tried again.`}</p>`;
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
