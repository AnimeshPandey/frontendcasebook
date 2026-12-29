import { run, apply, onServer, SEND } from './upload-sim.mjs';

const WRONG = { slow: 'a long spinner', orphan: 'a dropped photo is still on the server', wrong: 'the wrong photo was posted', lost: 'her caption is lost', sideways: 'the photo is on its side' };

const ART = {
  loaf: '<path d="M14 66c0-26 16-42 46-42s46 16 46 42zM40 34l10 18M58 30l10 22M78 36l8 16M6 66h108"/>',
  slice: '<path d="M32 66V38c-9-3-9-17 4-20 10-3 38-3 48 0 13 3 13 17 4 20v28zM6 66h108"/><circle cx="50" cy="40" r="3"/><circle cx="68" cy="50" r="4"/><circle cx="54" cy="55" r="2"/>',
};

const el = (tag, className, text = '') => {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
};

const current = (s) => s.sends.findLast((x) => x.photo === s.photo);
const share = (send) => send.sent / SEND[send.photo];

const status = (s) => {
  if (s.post) return `Posted after ${s.post.wait} s`;
  if (s.wrong.includes('lost')) return 'Posting failed';
  if (s.closed) return 'Post closed';
  if (!s.photo) return 'No photo yet';
  const send = current(s);
  if (!send) return 'Not sent yet';
  if (send.state === 'lost') return 'Upload failed';
  return send.state === 'arrived' ? 'Sent, ready to share' : `Sending, ${Math.round(share(send) * 100)}%`;
};

const fate = (s, send) => ({
  sending: `from ${send.from} s, ${Math.round(share(send) * 100)}%`,
  arrived: `${send.from} to ${send.end} s, on the server`,
  lost: `failed at ${send.end} s`,
  stopped: `stopped at ${send.end} s`,
  deleted: 'deleted from the server',
})[send.state];

const row = (name, note, from, length, span, bad) => {
  const li = el('li', `wire__row${bad ? ' wire__row--bad' : ''}`);
  const track = el('span', 'wire__track');
  track.setAttribute('aria-hidden', 'true');
  if (length !== null) {
    const bar = el('i', '');
    bar.style.insetInlineStart = `min(${(from / span) * 100}%, 100% - 3px)`;
    bar.style.width = `${(length / span) * 100}%`;
    track.append(bar);
  }
  li.append(el('strong', '', name), el('span', '', note), track);
  return li;
};

export function mount(scene) {
  const $ = (s) => scene.querySelector(s);
  let state = run([]);

  function picture() {
    const name = state.post?.photo ?? state.photo;
    const box = $('[data-photo]');
    if (!name) return box.replaceChildren(el('figcaption', '', state.closed ? 'Nothing left to post' : 'Choose a photo'));
    const turned = !!state.post && !state.post.upright;
    const art = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    art.setAttribute('viewBox', '0 0 120 80');
    art.setAttribute('aria-hidden', 'true');
    art.innerHTML = ART[name];
    art.classList.toggle('is-sideways', turned);
    box.replaceChildren(art, el('figcaption', '', `The ${name}${turned ? ', lying on its side' : ''}`));
  }

  function wire() {
    const span = Math.max(20, state.t);
    const rows = state.sends.map((send) => row(`The ${send.photo}`, fate(state, send), send.from, (send.end ?? state.t) - send.from, span, send.state === 'lost'));
    const post = state.post;
    rows.push(row('The post', post ? `made at ${post.at} s` : 'not made', post ? post.at - 1 : 0, post ? 1 : null, span, false));
    $('[data-wire]').replaceChildren(...rows);
  }

  function paint(from = state.log.length - 1) {
    picture();
    wire();
    const caption = $('[data-caption]');
    caption.textContent = state.caption ? 'First loaf!' : 'Write a caption';
    caption.classList.toggle('is-empty', !state.caption);
    const send = current(state);
    $('[data-progress]').value = state.post ? 1 : send && !state.closed ? share(send) : 0;
    $('[data-status]').textContent = status(state);
    $('[data-server]').textContent = onServer(state).map((n) => `the ${n}`).join(', ') || 'Nothing';
    $('[data-wrong]').textContent = state.wrong.map((w) => WRONG[w]).join(', ') || 'Nothing';
    $('[data-wrong]').closest('.holds').classList.toggle('is-dead', state.wrong.length > 0);
    const news = state.log.slice(Math.max(0, from)).map((e) => e.text).join('. ');
    const heard = $('[data-say]');
    // A repeated sentence is only read again if the text changes.
    heard.textContent = news && heard.textContent === news ? `${news}\u00a0` : news;
    const lane = $('[data-lane]');
    lane.replaceChildren(...state.log.slice(-20).map((e) => el('li', `lane lane--${e.kind}`, e.text)));
    lane.scrollTop = lane.scrollHeight;
    for (const input of scene.querySelectorAll('[data-toggle]')) input.checked = state[input.dataset.toggle];
    const open = !!state.photo && !state.post && !state.closed;
    $('[data-act="pick"]').disabled = !!state.photo || state.closed;
    for (const a of ['write', 'share', 'close']) $(`[data-act="${a}"]`).disabled = !open;
    $('[data-act="swap"]').disabled = !open || state.photo !== 'loaf';
    $('[data-act="tunnel"]').disabled = !!state.post || state.closed;
  }

  const act = (action) => {
    const focused = scene.contains(document.activeElement) ? document.activeElement : null;
    const before = state.log.length;
    state = apply(state, action);
    paint(before);
    if (action === 'restart') $('[data-say]').textContent = 'Started again';
    if (focused?.disabled) $('[data-act="restart"]').focus();
  };

  scene.addEventListener('change', (e) => {
    const t = e.target.dataset.toggle;
    if (t) act(`${t}:${e.target.checked ? 'on' : 'off'}`);
  });
  scene.addEventListener('click', (e) => {
    const a = e.target.closest('[data-act]')?.dataset.act;
    if (a) act(a);
  });
  paint();

  return {
    show(actions) {
      state = run(actions);
      paint();
    },
  };
}
