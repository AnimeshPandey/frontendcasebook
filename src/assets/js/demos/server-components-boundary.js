import { wireToggleDemo } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'min-height:40px;padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const TREE = [
  { name: 'page.tsx', depth: 0, kb: 3, imports: [] },
  { name: 'ArticleBody', depth: 1, kb: 4, imports: [['markdown parser', 31], ['syntax highlighter', 48]] },
  { name: 'AuthorCard', depth: 1, kb: 2, imports: [['date library', 18]] },
  { name: 'LikeButton', depth: 1, kb: 2, imports: [], interactive: true },
  { name: 'ShareMenu', depth: 1, kb: 3, imports: [], interactive: true },
  { name: 'Comments', depth: 1, kb: 5, imports: [['sanitizer', 9], ['date library', 0]] },
];
const ERROR = 'Functions cannot be passed directly to Client Components unless you explicitly expose it by marking it with "use server". Or maybe you meant to call this function rather than return it.';

function setup(vp, mode) {
  const fixed = mode === 'fixed';
  const client = (n) => (fixed ? n.interactive : true);
  const kb = TREE.filter(client).reduce((a, n) => a + n.kb + n.imports.reduce((b, [, k]) => b + k, 0), 0);
  vp.innerHTML = `
    <pre style="margin:0;padding:8px 10px;border:1px solid var(--casebook-border);border-radius:8px;font-size:12px;overflow:auto;"><code>${fixed
      ? "// LikeButton.tsx\n'use client';\nexport function LikeButton({ postId, initialLikes }) { … }\n\n// page.tsx (a Server Component)\n&lt;LikeButton postId={post.id} initialLikes={post.likes} /&gt;"
      : "// page.tsx\n'use client'; // added so LikeButton could use useState\nimport { marked } from 'marked';\nimport { highlight } from 'highlighter';\n…"}</code></pre>
    <ul style="list-style:none;margin:8px 0 0;padding:0;font-size:12.5px;">${TREE.map((n) => `<li style="padding:3px 0 3px ${n.depth * 18}px;"><span style="display:inline-block;min-width:110px;">${n.name}</span> <span style="padding:1px 6px;border-radius:4px;font-size:11.5px;border:1px solid ${client(n) ? BAD : OK};color:${client(n) ? BAD : OK};">${client(n) ? 'client' : 'server'}</span>${n.imports.filter(([, k]) => k).map(([m, k]) => ` <span style="color:var(--casebook-ink-faint);">+ ${m} ${k} KB</span>`).join('')}</li>`).join('')}</ul>
    <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:8px;align-items:center;">
      <button type="button" data-like style="${BTN}">♥ <span data-n>12</span></button>
      ${fixed ? '<label style="font-size:13px;display:flex;gap:6px;align-items:center;"><input type="checkbox" data-fn> Pass <code>onLike</code> from the server page</label>' : ''}
    </div>
    <div data-out role="status" style="margin-top:6px;font-size:13px;line-height:1.6;color:var(--casebook-ink);"></div>`;
  const $ = (s) => vp.querySelector(s);
  const summary = () => (fixed
    ? `<strong style="color:${OK};">${kb} KB of client JavaScript</strong> for this page: just the two interactive components. The markdown parser, highlighter, date library and sanitizer run on the server and never reach the browser.`
    : `<strong style="color:${BAD};">${kb} KB of client JavaScript</strong> for this page. <code>'use client'</code> marks the module and everything it imports as client code, so every library the article uses ships to the browser.`);
  $('[data-out]').innerHTML = summary();
  let likes = 12;
  $('[data-like]').addEventListener('click', () => { likes += 1; $('[data-n]').textContent = likes; });
  $('[data-fn]')?.addEventListener('change', (e) => {
    $('[data-out]').innerHTML = e.target.checked
      ? `<strong style="color:${BAD};">The server render fails:</strong> <code style="white-space:normal;">${ERROR}</code> Props that cross the boundary have to be serializable, so pass the post id and let LikeButton call a Server Function.`
      : summary();
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
