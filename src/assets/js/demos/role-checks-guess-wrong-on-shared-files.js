import { wireToggleDemo } from './_demo-utils.js';
import { btn, status } from './kit/kit.js';

export const ACTIONS = ['view', 'edit', 'share', 'delete'];
const LABEL = { view: 'View', edit: 'Edit', share: 'Share', delete: 'Delete' };
export const NEEDS = { view: 'viewer', edit: 'editor', share: 'owner', delete: 'owner' };
const IMPLIED_BY = { viewer: 'editor', editor: 'owner' };

export const PEOPLE = [
  { id: 'ana', name: 'Ana', role: 'member' },
  { id: 'ben', name: 'Ben', role: 'member' },
  { id: 'chidi', name: 'Chidi', role: 'guest' },
  { id: 'dana', name: 'Femi', role: 'admin' },
];
export const DOCS = [
  { id: 'plan', title: 'Launch plan' },
  { id: 'press', title: 'Press release' },
  { id: 'pricing', title: 'Pricing' },
  { id: 'budget', title: 'Budget' },
  { id: 'quotes', title: 'Customer quotes' },
  { id: 'sales', title: 'Sales notes' },
];
export const ROLE_TABLE = { admin: ACTIONS, member: ['view', 'edit'], guest: ['view'] };

export const TUPLES = [
  'folder:launch#owner@group:admins#member',
  'folder:launch#editor@group:design#member',
  'folder:launch#viewer@group:staff#member',
  ...DOCS.map((d) => `doc:${d.id}#parent@folder:launch`),
  'doc:plan#owner@user:ana',
  'doc:press#editor@user:chidi',
  'doc:sales#owner@user:ben',
  'group:admins#member@user:dana',
  'group:design#member@user:ana',
  'group:staff#member@group:design#member',
  'group:staff#member@user:ben',
  'group:staff#member@user:dana',
];

export const RTT_MS = 80;
export const PARALLEL = 6;
export const requestMs = (requests) => Math.ceil(requests / PARALLEL) * RTT_MS;

export function makeStore(tuples = TUPLES) {
  const index = new Map();
  for (const t of tuples) {
    const [left, subject] = t.split('@');
    if (!index.has(left)) index.set(left, []);
    index.get(left).push(subject);
  }
  return { reads: 0, read(object, relation) { this.reads++; return index.get(`${object}#${relation}`) || []; } };
}

export const newBatch = () => ({ memo: new Map(), path: new Set(), cut: 0 });

export function check(store, object, relation, user, ctx = newBatch()) {
  const key = `${object}#${relation}@${user}`;
  if (ctx.memo.has(key)) return ctx.memo.get(key);
  if (ctx.path.has(key)) { ctx.cut++; return false; }
  ctx.path.add(key);
  const before = ctx.cut;
  let ok = false;
  for (const s of store.read(object, relation)) {
    const [obj, rel] = s.split('#');
    if (s === user || (rel && check(store, obj, rel, user, ctx))) { ok = true; break; }
  }
  if (!ok && IMPLIED_BY[relation]) ok = check(store, object, IMPLIED_BY[relation], user, ctx);
  if (!ok && !object.startsWith('group:')) {
    for (const p of store.read(object, 'parent')) if (check(store, p, relation, user, ctx)) { ok = true; break; }
  }
  ctx.path.delete(key);
  // A false reached by cutting a group cycle may be wrong, so it isn't reused.
  if (ok || ctx.cut === before) ctx.memo.set(key, ok);
  return ok;
}

export const allows = (person, docId, action) => check(makeStore(), `doc:${docId}`, NEEDS[action], `user:${person.id}`);

export function listFor(person) {
  return DOCS.filter((d) => allows(person, d.id, 'view'));
}

export function byRole(person, docs) {
  const table = ROLE_TABLE[person.role];
  return { shown: docs.map(() => [...table]), requests: 0 };
}

export function byBatch(person, docs) {
  const store = makeStore();
  const ctx = newBatch();
  const shown = docs.map((d) => ACTIONS.filter((a) => check(store, `doc:${d.id}`, NEEDS[a], `user:${person.id}`, ctx)));
  return { shown, requests: 1, reads: store.reads };
}

export function bySeparateChecks(person, docs) {
  const store = makeStore();
  const shown = docs.map((d) => ACTIONS.filter((a) => check(store, `doc:${d.id}`, NEEDS[a], `user:${person.id}`)));
  return { shown, requests: docs.length * ACTIONS.length, reads: store.reads };
}

export function screen(person, mode) {
  const docs = listFor(person);
  const decided = mode === 'fixed' ? byBatch(person, docs) : byRole(person, docs);
  const rows = docs.map((doc, i) => {
    const shown = decided.shown[i];
    return {
      doc,
      shown,
      refused: shown.filter((a) => !allows(person, doc.id, a)),
      hidden: ACTIONS.filter((a) => !shown.includes(a) && allows(person, doc.id, a)),
    };
  });
  const sum = (k) => rows.reduce((n, r) => n + r[k].length, 0);
  return { docs, rows, buttons: docs.length * ACTIONS.length, shown: sum('shown'), refused: sum('refused'), hidden: sum('hidden'), requests: decided.requests, ms: requestMs(decided.requests), reads: decided.reads || 0 };
}

export function everyone(mode) {
  const all = PEOPLE.map((p) => screen(p, mode));
  const sum = (k) => all.reduce((n, s) => n + s[k], 0);
  return { buttons: sum('buttons'), refused: sum('refused'), hidden: sum('hidden'), wrong: sum('refused') + sum('hidden') };
}

const plural = (k, one, many) => `${k} ${k === 1 ? one : many}`;
const names = (acts) => acts.map((a) => LABEL[a]).join(', ');

function summary(person, s, fixed) {
  const all = everyone(fixed ? 'fixed' : 'broken');
  const head = `${person.name} (${person.role}): ${plural(s.shown, 'button', 'buttons')} shown on ${plural(s.docs.length, 'file', 'files')}.`;
  if (!fixed) {
    const tone = s.refused + s.hidden ? 'bad' : 'ok';
    const refused = s.refused ? `The server refuses ${s.refused} of them` : `The server accepts ${s.shown === 1 ? 'it' : 'every one'}`;
    const hidden = s.hidden ? `${plural(s.hidden, 'button', 'buttons')} it would allow ${s.hidden === 1 ? 'is' : 'are'} hidden` : 'nothing it would allow is hidden';
    return `<p style="margin:0;">${status(`${head} ${refused}, and ${hidden}.`, tone)}</p>
      <p style="margin:6px 0 0;">Decided from the role, with 0 requests. Across all four people, ${all.wrong} of ${all.buttons} buttons are wrong: ${all.refused} shown and refused, ${all.hidden} allowed and hidden.</p>`;
  }
  const each = bySeparateChecks(person, s.docs);
  return `<p style="margin:0;">${status(`${head} The server accepts every one, and nothing it would allow is hidden.`, 'ok')}</p>
    <p style="margin:6px 0 0;">One batched request decided all ${s.buttons} in ${s.ms} ms, at ${RTT_MS} ms a round trip. One request per button would be ${each.requests} requests, ${PARALLEL} at a time: ${requestMs(each.requests)} ms. The server read ${s.reads} stored tuples for the batch, and separate checks would read ${each.reads}. Across all four people, ${all.wrong} of ${all.buttons} buttons are wrong.</p>`;
}

function rowHtml(r, fixed) {
  const buttons = r.shown.map((a) => btn(LABEL[a], `data-act="${a}" data-doc="${r.doc.id}" aria-label="${LABEL[a]} ${r.doc.title}"`)).join('');
  const notes = [];
  if (r.refused.length) notes.push(status(`Shown, but the server refuses: ${names(r.refused)}`, 'bad'));
  if (r.hidden.length) notes.push(status(`Allowed, but hidden: ${names(r.hidden)}`, 'warn'));
  if (fixed && !notes.length && r.shown.length) notes.push(`<span style="color:var(--casebook-ink-muted);">Matches the server</span>`);
  return `<li style="padding:8px 0;border-top:1px solid var(--casebook-border);">
    <strong style="overflow-wrap:anywhere;">${r.doc.title}</strong>
    <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:6px;">${buttons}</div>
    ${notes.map((n) => `<p style="margin:4px 0 0;font-size:12px;">${n}</p>`).join('')}
  </li>`;
}

function setup(vp, mode) {
  const fixed = mode === 'fixed';
  vp.innerHTML = `
    <div style="font-size:13px;line-height:1.5;">
      <p style="margin:0;">${fixed
        ? 'When the folder opens, the app sends one batched check: every file on screen, times View, Edit, Share and Delete. The server follows groups, folders and owners, and the buttons come from its answers.'
        : 'The app reads the role in the sign-in token and looks it up in a table in the bundle: admins get every button, members View and Edit, guests View. The server still decides which files appear, and checks every button pressed.'}</p>
      <label for="rcg-who-${mode}" style="display:block;margin-top:10px;font-weight:700;">Signed in as</label>
      <select id="rcg-who-${mode}" data-who style="width:100%;max-width:100%;box-sizing:border-box;min-height:44px;padding:6px 10px;border:1px solid var(--casebook-border);border-radius:6px;background:var(--casebook-bg);color:var(--casebook-ink);font:inherit;">
        ${PEOPLE.map((p) => `<option value="${p.id}"${p.id === 'ben' ? ' selected' : ''}>${p.name}, ${p.role}</option>`).join('')}
      </select>
      <button class="dk-btn dk-btn--primary dk-mt-8" type="button" data-run>Open the Launch folder</button>
      <div data-out role="status" style="margin-top:10px;">Pick a person, then open the folder.</div>
      <div data-server role="status" style="margin-top:6px;"></div>
      <ul data-list style="list-style:none;margin:8px 0 0;padding:0;"></ul>
    </div>`;
  const who = vp.querySelector('[data-who]');
  const out = vp.querySelector('[data-out]');
  const server = vp.querySelector('[data-server]');
  const list = vp.querySelector('[data-list]');
  let opened = false;
  const open = () => {
    opened = true;
    const person = PEOPLE.find((p) => p.id === who.value);
    const s = screen(person, mode);
    out.innerHTML = summary(person, s, fixed);
    server.textContent = '';
    list.innerHTML = s.rows.map((r) => rowHtml(r, fixed)).join('');
  };
  vp.querySelector('[data-run]').addEventListener('click', open);
  who.addEventListener('change', () => opened && open());
  list.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const person = PEOPLE.find((p) => p.id === who.value);
    const doc = DOCS.find((d) => d.id === b.dataset.doc);
    const act = b.dataset.act;
    const ok = allows(person, doc.id, act);
    server.innerHTML = `${person.name} pressed ${LABEL[act]} on ${doc.title}. The server checked whether ${person.name} is ${{ owner: 'the owner', editor: 'an editor', viewer: 'a viewer' }[NEEDS[act]]} of ${doc.title}: ${status(ok ? '200 OK' : '403 Forbidden', ok ? 'ok' : 'bad')}.`;
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
