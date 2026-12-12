import { wireToggleDemo } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'min-height:40px;padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));

function authServer() {
  let n = 1;
  let valid = 'rt-1';
  let revoked = false;
  let calls = 0;
  return {
    get calls() { return calls; },
    async refresh(rt) {
      calls += 1;
      await wait(60 + Math.random() * 60);
      if (revoked) return { error: 'invalid_grant' };
      if (rt !== valid) { revoked = true; return { error: 'invalid_grant', reuse: true }; }
      n += 1;
      valid = `rt-${n}`;
      return { access: `at-${n}`, refresh: valid };
    },
  };
}

function mutex() {
  let tail = Promise.resolve();
  return (fn) => { const run = tail.then(fn); tail = run.catch(() => {}); return run; };
}

function setup(vp, mode) {
  const fixed = mode === 'fixed';
  const id = Math.random().toString(36).slice(2);
  vp.innerHTML = `
    <p style="margin:0;font-size:13px;">${fixed ? 'Authorization code flow with PKCE. Tokens live in memory, one tab refreshes at a time, and the result is broadcast to the others.' : 'Each tab reads the refresh token from <code>localStorage</code> and refreshes on its own.'} The server rotates refresh tokens and revokes the whole family if an old one comes back.</p>
    <button type="button" data-expire style="${BTN}font-weight:600;margin-top:8px;">Access token expires in all three tabs</button>
    <div data-tabs style="display:grid;grid-template-columns:repeat(auto-fit,minmax(96px,1fr));gap:6px;margin-top:8px;"></div>
    <div data-out role="status" style="margin-top:6px;font-size:13px;line-height:1.6;color:var(--casebook-ink);"></div>`;
  const $ = (s) => vp.querySelector(s);
  const server = authServer();
  const storage = { rt: 'rt-1' };
  const tabs = [1, 2, 3].map((n) => ({ n, rt: 'rt-1', state: 'Signed in', ch: fixed ? new BroadcastChannel(`cb-auth-${id}`) : null }));
  const lock = navigator.locks ? (fn) => navigator.locks.request(`cb-refresh-${id}`, fn) : mutex();
  const draw = () => {
    $('[data-tabs]').innerHTML = tabs.map((t) => `<div style="border:1px solid var(--casebook-border);border-radius:8px;padding:6px 8px;font-size:12.5px;"><strong>Tab ${t.n}</strong><br><span style="color:${t.state === 'Signed out' ? BAD : OK};">${t.state}</span><br><code style="font-size:11px;">${t.rt}</code></div>`).join('');
  };
  draw();
  for (const t of tabs) if (t.ch) t.ch.onmessage = (e) => { t.rt = e.data.refresh; t.state = 'Signed in, token shared'; draw(); };

  async function refreshBroken(t) {
    t.state = 'Refreshing…'; draw();
    const res = await server.refresh(storage.rt);
    if (res.error) { t.state = 'Signed out'; draw(); return res; }
    storage.rt = res.refresh; t.rt = res.refresh; t.state = 'Signed in'; draw();
    return res;
  }

  async function refreshFixed(t) {
    const seen = t.rt;
    t.state = 'Waiting for the lock…'; draw();
    return lock(async () => {
      if (t.rt !== seen) return { shared: true };
      t.state = 'Refreshing…'; draw();
      const res = await server.refresh(t.rt);
      if (res.error) { t.state = 'Signed out'; draw(); return res; }
      t.rt = res.refresh; t.state = 'Signed in, refreshed'; draw();
      t.ch.postMessage({ refresh: res.refresh });
      await wait(30);
      return res;
    });
  }

  $('[data-expire]').addEventListener('click', async (e) => {
    e.currentTarget.disabled = true;
    const results = await Promise.all(tabs.map((t) => (fixed ? refreshFixed(t) : refreshBroken(t))));
    const out = tabs.filter((t) => t.state === 'Signed out').length;
    const reuse = results.some((r) => r.reuse);
    $('[data-out]').innerHTML = out
      ? `<strong style="color:${BAD};">${out} of 3 tabs signed out.</strong> ${server.calls} refresh requests went out with the same token. The first one rotated it${reuse ? ', the next arrived with the old token, and the server treated that as theft and revoked the whole token family. The tab that won holds a revoked refresh token, so it signs out at its next refresh.' : ', and the rest were refused.'}`
      : `<strong style="color:${OK};">All three tabs stay signed in</strong> with ${server.calls} refresh request. ${navigator.locks ? 'The Web Locks API' : 'A lock'} let one tab refresh while the others waited, and BroadcastChannel gave them the new token.`;
    tabs.forEach((t) => t.ch?.close());
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
