import { wireToggleDemo } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'min-height:40px;padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const USERS = [{ id: 'u1', name: 'Ana Silva' }, { id: 'u2', name: 'Ben Okafor' }, { id: 'u3', name: 'Chen Wei' }];
const POSTS = [
  { id: 'p1', title: 'Moving the design tokens to CSS variables', author: 'u1', comments: [['c1', 'u2', 'Which themes first?'], ['c2', 'u1', 'Light and dark, then high contrast.']] },
  { id: 'p2', title: 'Our table component is too slow', author: 'u2', comments: [['c3', 'u1', 'Try windowing the rows.'], ['c4', 'u3', 'Agreed.']] },
  { id: 'p3', title: 'Release notes for 4.2', author: 'u3', comments: [['c5', 'u1', 'Shipped the date picker fix.'], ['c6', 'u1', 'And the focus ring.']] },
];

function nested() {
  const u = (id) => ({ ...USERS.find((x) => x.id === id) });
  return {
    me: u('u1'),
    posts: POSTS.map((p) => ({ id: p.id, title: p.title, author: u(p.author), comments: p.comments.map(([id, a, text]) => ({ id, text, author: u(a) })) })),
  };
}

function normalized() {
  const byId = (rows) => Object.fromEntries(rows.map((r) => [r.id, r]));
  return {
    me: 'u1',
    users: byId(USERS.map((x) => ({ ...x }))),
    posts: byId(POSTS.map((p) => ({ id: p.id, title: p.title, authorId: p.author, commentIds: p.comments.map(([id]) => id) }))),
    comments: byId(POSTS.flatMap((p) => p.comments.map(([id, a, text]) => ({ id, text, authorId: a })))),
  };
}

const renameNested = (s, id, name) => ({
  me: s.me.id === id ? { ...s.me, name } : s.me,
  posts: s.posts.map((p) => (p.author.id === id ? { ...p, author: { ...p.author, name } } : p)),
});
const renameNormalized = (s, id, name) => ({ ...s, users: { ...s.users, [id]: { ...s.users[id], name } } });

function view(s, mode) {
  if (mode === 'broken') return { me: s.me.name, posts: s.posts.map((p) => ({ ...p, by: p.author.name, comments: p.comments.map((c) => ({ text: c.text, by: c.author.name })) })) };
  const name = (id) => s.users[id].name;
  return { me: name(s.me), posts: Object.values(s.posts).map((p) => ({ ...p, by: name(p.authorId), comments: p.commentIds.map((cid) => ({ text: s.comments[cid].text, by: name(s.comments[cid].authorId) })) })) };
}

function setup(vp, mode) {
  let state = mode === 'broken' ? nested() : normalized();
  vp.innerHTML = `
    <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:end;">
      <label style="font-size:13px;color:var(--casebook-ink);">Ana's display name
        <input data-name value="Ana Okafor" style="display:block;margin-top:4px;min-height:40px;padding:4px 8px;border:1px solid var(--casebook-border);border-radius:6px;font:inherit;background:var(--casebook-bg);color:var(--casebook-ink);">
      </label>
      <button type="button" data-rename style="${BTN}font-weight:600;">Save name</button>
    </div>
    <div data-feed style="margin-top:10px;font-size:13px;line-height:1.5;color:var(--casebook-ink);"></div>
    <div data-out role="status" style="margin-top:8px;font-size:13px;line-height:1.6;color:var(--casebook-ink);"></div>`;

  const $ = (s) => vp.querySelector(s);
  const draw = () => {
    const v = view(state, mode);
    const target = mode === 'broken' ? state.me.name : state.users.u1.name;
    const mark = (by, uid) => (uid === 'u1' && by !== target ? `<strong style="color:${BAD};">${esc(by)}</strong>` : esc(by));
    $('[data-feed]').innerHTML = `<p style="margin:0 0 6px;">Signed in as <strong>${esc(v.me)}</strong></p>` + v.posts.map((p, i) =>
      `<div style="padding:6px 8px;margin-bottom:6px;border:1px solid var(--casebook-border);border-radius:8px;"><strong>${p.title}</strong> · ${mark(p.by, POSTS[i].author)}<ul style="margin:4px 0 0;padding-inline-start:18px;">${p.comments.map((c, k) => `<li>${mark(c.by, POSTS[i].comments[k][1])}: ${c.text}</li>`).join('')}</ul></div>`).join('');
    const copies = mode === 'broken' ? 1 + POSTS.filter((p) => p.author === 'u1').length + POSTS.flatMap((p) => p.comments).filter((c) => c[1] === 'u1').length : 1;
    const stale = mode === 'broken' ? v.posts.flatMap((p, i) => [[p.by, POSTS[i].author], ...p.comments.map((c, k) => [c.by, POSTS[i].comments[k][1]])]).filter(([by, uid]) => uid === 'u1' && by !== target).length : 0;
    $('[data-out]').innerHTML = `Copies of Ana in the store: <strong style="color:${copies > 1 ? BAD : OK};">${copies}</strong> · showing an old name: <strong style="color:${stale ? BAD : OK};">${stale}</strong>`;
  };
  draw();
  $('[data-rename]').addEventListener('click', () => {
    const name = $('[data-name]').value.trim() || 'Ana';
    state = mode === 'broken' ? renameNested(state, 'u1', name) : renameNormalized(state, 'u1', name);
    draw();
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
