import { wireToggleDemo } from './_demo-utils.js';

const clock = timeZone => new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone });

export function initDemo(root) {
  function setup(vp, fixed) {
    const serverZone = clock('UTC') === clock() ? 'America/New_York' : 'UTC';
    const card = time => `<div class="dk-p-12-14 dk-border dk-r-6 dk-bg-surface-2" data-card>
<p class="dk-fs-14 dk-m-b8 dk-ink">Updated: <strong data-time>${time}</strong></p>
<label class="dk-block dk-fs-12 dk-muted">Search orders
<input class="dk-block dk-w-full dk-border-box dk-mt-4 dk-p-8-10 dk-min-h-44 dk-fs-16 dk-border dk-r-6 dk-bg-surface dk-ink" type="text" autocomplete="off"></label></div>`;

    const btn = 'padding:5px 14px;background:var(--casebook-surface-2);border:1px solid var(--casebook-border);border-radius:6px;font-size:13px;cursor:pointer;min-height:44px;color:var(--casebook-ink);';
    vp.innerHTML = `<div class="dk-p-14-16">
<p class="dk-fs-12 dk-faint dk-m-b10">This HTML came from a server whose clock is on ${serverZone === 'UTC' ? 'UTC' : 'New York time'}. React hasn't loaded yet. Type something in the box, then load it.</p>
<div data-host></div>
<div class="dk-flex dk-gap-8 dk-wrap dk-mt-12">
  <button type="button" data-hydrate style="${btn}font-weight:600;">Load React</button>
  <button class="dk-btn" type="button" data-reset>Start again</button>
</div>
<p class="dk-fs-13 dk-lh-15 dk-m-t12 dk-ink" data-out aria-live="polite"></p>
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
