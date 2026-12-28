import { run, apply } from './message-ticks-sim.mjs';

const LABEL = { clock: 'not confirmed yet', sent: 'sent', delivered: 'delivered', read: 'read' };
const CLOCK = '<svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="8" cy="8" r="6.5"/><path d="M8 4.5V8l2.5 1.5"/></svg>';
const MARK = { clock: CLOCK, sent: '✓', delivered: '✓✓', read: '✓✓' };

function item(text, mine, status) {
  const li = document.createElement('li');
  li.className = mine ? 'msg msg--mine' : 'msg';
  const body = document.createElement('span');
  body.textContent = text;
  li.append(body);
  if (status) {
    const tick = document.createElement('span');
    tick.className = `msg__tick msg__tick--${status}`;
    tick.innerHTML = `<span aria-hidden="true">${MARK[status]}</span><span class="visually-hidden">${LABEL[status]}</span>`;
    li.append(tick);
  }
  return li;
}

function fill(list, items, empty) {
  list.replaceChildren(...items);
  if (!items.length) {
    const li = document.createElement('li');
    li.className = 'msg__empty';
    li.textContent = empty;
    list.append(li);
  }
  list.scrollTop = list.scrollHeight;
}

export function mount(scene) {
  const $ = (s) => scene.querySelector(s);
  let state = run([]);

  function paint() {
    fill($('[data-chat]'), state.outbox.map((m) => item(m.text, true, m.status)), 'No messages yet');
    fill($('[data-friend]'), state.friend.map((m) => item(m.text, false)), 'Nothing has arrived');
    fill($('[data-lane]'), state.log.map((e) => {
      const li = document.createElement('li');
      li.className = `lane lane--${e.kind}`;
      li.textContent = e.text;
      return li;
    }), 'Quiet so far');
    $('[data-signal-label]').textContent = state.signal ? 'Signal' : 'No signal';
    scene.dataset.signal = state.signal ? 'on' : 'off';
    $('[data-where]').textContent = state.signal ? 'On the train' : 'In a tunnel';
    $('[data-toggle="signal"]').checked = state.signal;
    $('[data-toggle="friend"]').checked = state.friendOnline;
    $('[data-toggle="sameid"]').checked = state.sameId;
  }

  const act = (a) => { state = apply(state, a); paint(); };
  $('[data-composer]').addEventListener('submit', (e) => {
    e.preventDefault();
    act(`send:${e.target.elements.text.value}`);
  });
  scene.addEventListener('change', (e) => {
    const t = e.target.dataset.toggle;
    if (t) act(`${t}:${e.target.checked ? 'on' : 'off'}`);
  });
  scene.addEventListener('click', (e) => {
    const a = e.target.closest('[data-act]');
    if (a) act(a.dataset.act);
  });
  paint();

  return {
    show(actions) {
      state = run(actions);
      paint();
    },
  };
}
