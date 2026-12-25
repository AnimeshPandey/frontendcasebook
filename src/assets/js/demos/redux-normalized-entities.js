import { wireToggleDemo } from './_demo-utils.js';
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
    <div class="dk-flex dk-wrap dk-gap-8 dk-items-end">
      <label class="dk-fs-13 dk-ink">Ana's display name
        <input class="dk-block dk-mt-4 dk-min-h-40 dk-p-4-8 dk-border dk-r-6 dk-font-inherit dk-bg dk-ink" data-name value="Ana Okafor">
      </label>
      <button class="dk-btn" type="button" data-rename>Save name</button>
    </div>
    <div class="dk-mt-10 dk-fs-13 dk-lh-15 dk-ink" data-feed></div>
    <div class="dk-mt-8 dk-fs-13 dk-lh-16 dk-ink" data-out role="status"></div>`;

  const $ = (s) => vp.querySelector(s);
  const draw = () => {
    const v = view(state, mode);
    const target = mode === 'broken' ? state.me.name : state.users.u1.name;
    const mark = (by, uid) => (uid === 'u1' && by !== target ? `<strong class="dk-bad">${esc(by)}</strong>` : esc(by));
    $('[data-feed]').innerHTML = `<p class="dk-m-b6">Signed in as <strong>${esc(v.me)}</strong></p>` + v.posts.map((p, i) =>
      `<div class="dk-p-6-8 dk-mb-6 dk-border dk-r-8"><strong>${p.title}</strong> · ${mark(p.by, POSTS[i].author)}<ul class="dk-m-t4 dk-p-is-18">${p.comments.map((c, k) => `<li>${mark(c.by, POSTS[i].comments[k][1])}: ${c.text}</li>`).join('')}</ul></div>`).join('');
    const copies = mode === 'broken' ? 1 + POSTS.filter((p) => p.author === 'u1').length + POSTS.flatMap((p) => p.comments).filter((c) => c[1] === 'u1').length : 1;
    const stale = mode === 'broken' ? v.posts.flatMap((p, i) => [[p.by, POSTS[i].author], ...p.comments.map((c, k) => [c.by, POSTS[i].comments[k][1]])]).filter(([by, uid]) => uid === 'u1' && by !== target).length : 0;
    $('[data-out]').innerHTML = `Copies of Ana in the store: <strong class="${copies > 1 ? 'dk-bad' : 'dk-ok'}">${copies}</strong> · showing an old name: <strong class="${stale ? 'dk-bad' : 'dk-ok'}">${stale}</strong>`;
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
