import { wireToggleDemo } from './_demo-utils.js';
import { status } from './kit/kit.js';

const SIZE = 10;
const GIVE_UP = 2000; // how long a request waits for a connection, in milliseconds
const QUERY = 20;

/** One minute of a shop: ten product pages and two checkouts a second, ten connections. */
export function play({ release, slow = true }) {
  const charge = slow ? 8000 : 250;
  const count = { pages: 0, pagesFailed: 0, checkouts: 0, checkoutsFailed: 0 };
  let free = SIZE;
  let waiting = [];
  let busy = []; // connections in use
  let paying = []; // fixed checkouts waiting on the provider without a connection
  const ask = (now, hold, then, fail) => waiting.push({ now, hold, then, fail });

  for (let now = 0; now < 60000 || busy.length || waiting.length || paying.length; now += 10) {
    for (const use of busy.filter((b) => b.until <= now)) {
      free++;
      use.then?.(now);
    }
    busy = busy.filter((b) => b.until > now);
    for (const p of paying.filter((b) => b.until <= now)) ask(now, QUERY, null, null);
    paying = paying.filter((b) => b.until > now);

    if (now < 60000 && now % 100 === 0) {
      count.pages++;
      ask(now, QUERY, null, () => count.pagesFailed++);
    }
    if (now < 60000 && now % 500 === 0) {
      count.checkouts++;
      const then = release ? (at) => paying.push({ until: at + charge }) : null;
      ask(now, release ? QUERY : QUERY + charge + QUERY, then, () => count.checkoutsFailed++);
    }

    for (const w of waiting.filter((x) => now - x.now >= GIVE_UP)) w.fail?.();
    waiting = waiting.filter((x) => now - x.now < GIVE_UP);
    while (free > 0 && waiting.length) {
      const next = waiting.shift();
      free--;
      busy.push({ until: now + next.hold, then: next.then });
    }
  }
  return count;
}

export function initDemo(root) {
  let slow = true;
  let release = false;

  const draw = (vp) => {
    if (!vp.querySelector('[data-out]')) {
      vp.innerHTML = `
        <div><label class="dk-check"><input type="checkbox" data-flag="slow" checked> <span>Payment provider takes 8 seconds (not a quarter of one)</span></label></div>
        <div class="dk-mt-10 dk-fs-13 dk-lh-15" data-out></div>`;
      vp.addEventListener('change', (event) => {
        if (event.target.dataset?.flag !== 'slow') return;
        slow = event.target.checked;
        draw(vp);
      });
    }
    const c = play({ release, slow });
    const failed = c.pagesFailed + c.checkoutsFailed;
    vp.querySelector('[data-out]').innerHTML = `
      <p class="dk-m-0">Product pages that failed: <strong>${c.pagesFailed} of ${c.pages}</strong></p>
      <p class="dk-m-0">Checkouts that never started: <strong>${c.checkoutsFailed} of ${c.checkouts}</strong></p>
      <p class="dk-m-0 dk-mt-10" role="status">${failed === 0 ? status('Every request got a connection.', 'ok') : status(`${failed} requests gave up waiting.`, 'bad')}</p>`;
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => { release = false; draw(vp); },
    renderFixed: (vp) => { release = true; draw(vp); },
  });
}
