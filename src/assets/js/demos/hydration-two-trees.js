import { wireToggleDemo } from './_demo-utils.js';

const clock = timeZone => new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone });

export function initDemo(root) {
  function setup(vp, fixed) {
    const serverZone = clock('UTC') === clock() ? 'America/New_York' : 'UTC';
    const card = time => `<div data-card style="padding:12px 14px;border:1px solid var(--casebook-border);border-radius:6px;background:var(--casebook-surface-2);">
<p style="font-size:14px;margin:0 0 8px;color:var(--casebook-ink);">Updated: <strong data-time>${time}</strong></p>
<label style="display:block;font-size:12px;color:var(--casebook-ink-muted);">Search orders
<input type="text" autocomplete="off" style="display:block;width:100%;box-sizing:border-box;margin-top:4px;padding:8px 10px;min-height:44px;font-size:16px;border:1px solid var(--casebook-border);border-radius:6px;background:var(--casebook-surface);color:var(--casebook-ink);"></label></div>`;

    const btn = 'padding:5px 14px;background:var(--casebook-surface-2);border:1px solid var(--casebook-border);border-radius:6px;font-size:13px;cursor:pointer;min-height:44px;color:var(--casebook-ink);';
    vp.innerHTML = `<div style="padding:14px 16px;">
<p style="font-size:12px;color:var(--casebook-ink-faint);margin:0 0 10px;">This HTML came from a server whose clock is on ${serverZone === 'UTC' ? 'UTC' : 'New York time'}. React hasn't loaded yet. Type something in the box, then load it.</p>
<div data-host></div>
<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px;">
  <button type="button" data-hydrate style="${btn}font-weight:600;">Load React</button>
  <button type="button" data-reset style="${btn}">Start again</button>
</div>
<p data-out aria-live="polite" style="font-size:13px;line-height:1.5;margin:12px 0 0;color:var(--casebook-ink);"></p>
</div>`;

    const host = vp.querySelector('[data-host]');
    const out = vp.querySelector('[data-out]');
    const go = vp.querySelector('[data-hydrate]');
    const timeIn = el => el.querySelector('[data-time]').textContent;

    function serve() {
      host.innerHTML = card(fixed ? '--:--' : clock(serverZone));
      out.textContent = '';
      go.disabled = false;
    }

    function hydrate() {
      const server = host.querySelector('[data-card]');
      const typed = server.querySelector('input').value;
      const client = document.createElement('div');
      client.innerHTML = card(fixed ? '--:--' : clock());
      go.disabled = true;
      if (timeIn(server) === timeIn(client)) {
        server.querySelector('[data-time]').textContent = clock();
        out.textContent = `The HTML matched, so React kept it. An effect then filled in your local time.${typed ? ' Your text is still there.' : ''}`;
      } else {
        const was = timeIn(server);
        host.replaceChildren(client.firstElementChild);
        out.textContent = `Mismatch: the server said ${was}, your browser says ${timeIn(host)}. React threw the server's HTML away and built it again.${typed ? ` "${typed}" is gone.` : ''}`;
      }
    }

    go.addEventListener('click', hydrate);
    vp.querySelector('[data-reset]').addEventListener('click', serve);
    serve();
  }

  wireToggleDemo(root, {
    renderBroken: vp => setup(vp, false),
    renderFixed:  vp => setup(vp, true),
  });
}
