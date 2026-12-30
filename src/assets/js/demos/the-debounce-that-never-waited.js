import { wireToggleDemo } from './_demo-utils.js';

const WAIT = 300;

const debounce = (fn, ms) => {
  let timer;
  return (value) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(value), ms);
  };
};

const draw = (vp, kept) => {
  vp.innerHTML = `<p class="dk-m-0 dk-fs-13 dk-lh-15">A search box that waits ${WAIT} ms after the last letter. This demo redraws the way React does: each letter runs the component code again.</p>
    <label class="dk-block dk-mt-8 dk-m-0 dk-fs-13 dk-lh-15">Search <input type="text" class="dk-p-8 dk-border dk-r-8 dk-max-w-full" data-field autocomplete="off"></label>
    <p class="dk-mt-8 dk-m-0"><button type="button" class="dk-btn dk-btn--primary" data-type>Type "house"</button></p>
    <p class="dk-break dk-mt-8 dk-m-0 dk-fs-13 dk-lh-15"><strong role="status" data-state>No requests yet.</strong></p>`;
  const field = vp.querySelector('[data-field]');
  const button = vp.querySelector('[data-type]');
  const status = vp.querySelector('[data-state]');
  let sent = [];
  let settle;
  let reported = false;
  const report = () => {
    reported = true;
    status.textContent = `${sent.length} ${sent.length === 1 ? 'request' : 'requests'} sent: ${sent.join(', ')}`;
    status.className = sent.length > 1 ? 'dk-bad' : 'dk-ok';
  };
  const send = (value) => {
    sent.push(value);
    clearTimeout(settle);
    settle = setTimeout(report, WAIT);
  };
  let timer;
  const component = (value) => {
    if (reported) {
      sent = [];
      reported = false;
    }
    if (kept) {
      // one timer that outlives the render, cleared before it is set again
      clearTimeout(timer);
      timer = setTimeout(() => send(value), WAIT);
    } else {
      const search = debounce(send, WAIT); // a new timer on every render
      search(value);
    }
  };
  field.addEventListener('input', () => component(field.value));
  button.addEventListener('click', () => {
    button.disabled = true;
    sent = [];
    reported = false;
    field.value = '';
    status.textContent = 'Typing...';
    status.className = '';
    const word = 'house';
    let i = 0;
    const next = () => {
      if (!field.isConnected) return;
      i += 1;
      field.value = word.slice(0, i);
      component(field.value);
      if (i < word.length) setTimeout(next, 40);
      else button.disabled = false;
    };
    next();
  });
};

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, false),
    renderFixed: (vp) => draw(vp, true),
  });
}
