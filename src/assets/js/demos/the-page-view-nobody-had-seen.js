import { wireToggleDemo } from './_demo-utils.js';

export function countNow(doc, send) {
  send('view');
}

export function countWhenSeen(doc, send) {
  if (doc.prerendering) doc.addEventListener('prerenderingchange', () => send('view'), { once: true });
  else send('view');
}

export function initDemo(root) {
  const draw = (vp, count) => {
    vp.innerHTML = `<p class="dk-fs-13 dk-lh-15">This only pretends to prerender.</p><div class="dk-row dk-gap-8 dk-mt-8">
        <button type="button" class="dk-btn" data-hover>Point at the link</button>
        <button type="button" class="dk-btn" data-open disabled>Click the link</button>
      </div>
      <p class="dk-mt-8 dk-fs-13 dk-lh-15" role="status" data-out>Views counted for the price page: <strong>0</strong>.</p>`;
    // A small stand in for the next page's document while the browser prerenders it.
    const doc = new EventTarget();
    let views = 0;
    const show = (state) => {
      const right = views === (state === 'opened' ? 1 : 0);
      vp.querySelector('[data-out]').innerHTML = `Views counted for the price page: <strong class="${right ? 'dk-ok' : 'dk-bad'}">${views}</strong>. ${state === 'opened' ? 'The reader is on the page.' : 'The reader has not opened it.'}`;
    };
    vp.querySelector('[data-hover]').addEventListener('click', (event) => {
      event.currentTarget.disabled = true;
      vp.querySelector('[data-open]').disabled = false;
      doc.prerendering = true;
      count(doc, () => { views += 1; });
      show('hovered');
    });
    vp.querySelector('[data-open]').addEventListener('click', (event) => {
      event.currentTarget.disabled = true;
      doc.prerendering = false;
      doc.dispatchEvent(new Event('prerenderingchange'));
      show('opened');
    });
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, countNow),
    renderFixed: (vp) => draw(vp, countWhenSeen),
  });
}
