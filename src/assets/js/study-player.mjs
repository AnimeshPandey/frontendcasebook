// Plays the beats printed on the page over the live scene. The page stays the source.
import { run, apply } from './studies/message-ticks-sim.mjs';

const root = document.querySelector('[data-study]');
const scene = root && root.querySelector('[data-scene]');
if (scene) init();

function init() {
  const $ = (s) => scene.querySelector(s);
  const LABEL = { clock: 'not confirmed yet', sent: 'sent', delivered: 'delivered', read: 'read' };
  const CLOCK = '<svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="8" cy="8" r="6.5"/><path d="M8 4.5V8l2.5 1.5"/></svg>';
  const MARK = { clock: CLOCK, sent: '✓', delivered: '✓✓', read: '✓✓' };
  let state = run([]);
  let playing = null;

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
    scene.querySelector('[data-toggle="signal"]').checked = state.signal;
    scene.querySelector('[data-toggle="friend"]').checked = state.friendOnline;
    scene.querySelector('[data-toggle="sameid"]').checked = state.sameId;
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

  const beats = [];
  root.querySelectorAll('[data-study-chapter]').forEach((ch, c) => {
    ch.querySelectorAll('[data-beat]').forEach((li) => beats.push({
      c,
      chapter: ch.dataset.studyChapter,
      who: li.dataset.who,
      mood: Number(li.dataset.mood),
      cam: li.dataset.cam,
      do: JSON.parse(li.dataset.do),
      say: li.querySelector('[data-say]').textContent,
      pin: li.querySelector('[data-pin]')?.textContent || '',
      basis: li.querySelector('[data-basis]')?.textContent || '',
    }));
  });

  const boxes = root.querySelectorAll('[data-checklist] input');
  const score = root.querySelector('[data-score]');
  root.querySelector('[data-checklist]').addEventListener('change', () => {
    score.textContent = `Your app does ${[...boxes].filter((b) => b.checked).length} of ${boxes.length}.`;
  });

  const clearSpots = () => scene.querySelectorAll('.hotspot').forEach((el) => el.remove());

  function hotspots(upTo) {
    clearSpots();
    let n = 0;
    beats.forEach((b, j) => {
      if (!b.pin) return;
      n += 1;
      const target = scene.querySelector(`[data-cam="${b.cam}"]`);
      if (j > upTo || !target) return;
      const dot = document.createElement('button');
      dot.type = 'button';
      dot.className = 'hotspot';
      dot.textContent = n;
      dot.setAttribute('aria-label', `Principle ${n}: ${b.pin}`);
      dot.addEventListener('focus', () => playing?.dlg.open && camera(b.cam));
      dot.addEventListener('click', () => {
        if (!playing?.dlg.open) return;
        go(j);
        playing.next.focus();
      });
      target.append(dot);
    });
  }

  const play = root.querySelector('[data-study-play]');
  play.hidden = false;
  play.addEventListener('click', open);

  function face(mood) {
    const bend = Math.round((mood - 50) / 5);
    return `<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="21"/><circle class="eye" cx="17" cy="20" r="2.6"/><circle class="eye" cx="31" cy="20" r="2.6"/><path d="M15 32 Q24 ${32 + bend} 33 32"/></svg>`;
  }

  function open() {
    if (!playing) build();
    playing.stage.append(scene);
    playing.dlg.showModal();
    document.documentElement.style.overflow = 'hidden';
    go(0);
    playing.next.focus();
  }

  function build() {
    const dlg = document.createElement('dialog');
    dlg.className = 'player';
    dlg.setAttribute('aria-label', `Study: ${root.querySelector('h1').textContent}`);
    dlg.innerHTML = `
      <div class="player__top"><nav aria-label="Chapters" data-bar></nav><button type="button" data-close aria-label="Close the study">×</button></div>
      <p class="player__chapter" data-chapter></p>
      <div class="player__mood"><p aria-hidden="true">Meera's mood</p><div role="meter" aria-label="How Meera feels" aria-valuemin="0" aria-valuemax="100" data-mood><span data-fill></span></div></div>
      <div class="player__stage" data-stage></div>
      <div class="player__foot">
        <div class="player__who" data-face></div>
        <div class="player__bubble" aria-live="polite"><p><strong data-name></strong> <span data-line></span></p><small class="study-basis" data-source hidden></small><p class="study-pin" data-pinned hidden></p></div>
        <div class="player__nav"><button type="button" class="btn btn--ghost" data-back>Back</button><span data-count></span><button type="button" class="btn btn--primary" data-next>Next</button></div>
      </div>`;
    document.body.append(dlg);
    const q = (s) => dlg.querySelector(s);
    playing = { dlg, q, stage: q('[data-stage]'), next: q('[data-next]'), i: 0 };

    const titles = [...new Set(beats.map((b) => b.chapter))];
    titles.forEach((title, c) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.innerHTML = '<span></span>';
      b.firstChild.textContent = title;
      b.addEventListener('click', () => go(beats.findIndex((x) => x.c === c)));
      q('[data-bar]').append(b);
    });

    q('[data-close]').addEventListener('click', () => dlg.close());
    q('[data-back]').addEventListener('click', () => go(playing.i - 1));
    playing.next.addEventListener('click', () => (playing.i === beats.length - 1 ? dlg.close() : go(playing.i + 1)));
    dlg.addEventListener('keydown', (e) => {
      if (e.target.closest('input, textarea, select')) return;
      if (e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); go(playing.i + 1); }
      if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); go(playing.i - 1); }
    });
    let x0 = null;
    playing.stage.addEventListener('pointerdown', (e) => { x0 = e.pointerType === 'mouse' || e.target.closest('input, button, label') ? null : e.clientX; });
    playing.stage.addEventListener('pointerup', (e) => {
      if (x0 !== null && Math.abs(e.clientX - x0) > 60) go(playing.i + (e.clientX < x0 ? 1 : -1));
      x0 = null;
    });
    dlg.addEventListener('close', () => {
      scene.style.transform = '';
      scene.querySelectorAll('.is-spot').forEach((el) => el.classList.remove('is-spot'));
      clearSpots();
      root.querySelector('[data-study-home]').append(scene);
      document.documentElement.style.overflow = '';
      play.focus({ preventScroll: true });
    });
    addEventListener('resize', () => dlg.open && camera(beats[playing.i].cam));
  }

  function camera(name) {
    const stage = playing.stage;
    const target = name === 'all' ? scene : scene.querySelector(`[data-cam="${name}"]`) || scene;
    scene.querySelectorAll('.is-spot').forEach((el) => el.classList.remove('is-spot'));
    if (target !== scene) target.classList.add('is-spot');
    // Layout offsets, because a running transition skews getBoundingClientRect.
    const t = target === scene
      ? { left: 0, top: 0, width: scene.offsetWidth, height: scene.offsetHeight }
      : { left: target.offsetLeft, top: target.offsetTop, width: target.offsetWidth, height: target.offsetHeight };
    const pad = 16;
    const k = Math.min((stage.clientWidth - pad) / t.width, (stage.clientHeight - pad) / t.height, 1.35);
    const x = stage.clientWidth / 2 - (t.left + t.width / 2) * k;
    const y = stage.clientHeight / 2 - (t.top + t.height / 2) * k;
    scene.style.transform = `translate(${x}px, ${y}px) scale(${k})`;
  }

  function go(i) {
    if (i < 0 || i >= beats.length) return;
    const { q } = playing;
    const b = beats[i];
    playing.i = i;
    state = run(beats.slice(0, i + 1).flatMap((x) => x.do));
    paint();
    hotspots(i);
    q('[data-chapter]').textContent = b.chapter;
    q('[data-bar]').querySelectorAll('button').forEach((el, c) => {
      el.setAttribute('aria-current', c === b.c ? 'step' : 'false');
      el.classList.toggle('is-done', c < b.c);
    });
    q('[data-name]').textContent = b.who === 'casey' ? 'Casey:' : 'Meera:';
    q('[data-line]').textContent = b.say;
    q('[data-pinned]').hidden = !b.pin;
    q('[data-pinned]').textContent = b.pin;
    q('[data-source]').hidden = !b.basis;
    q('[data-source]').textContent = b.basis;
    q('[data-face]').innerHTML = face(b.mood);
    q('[data-mood]').setAttribute('aria-valuenow', b.mood);
    q('[data-fill]').style.setProperty('--mood', `${b.mood}%`);
    q('[data-mood]').classList.toggle('is-low', b.mood < 50);
    q('[data-count]').textContent = `${i + 1} / ${beats.length}`;
    q('[data-back]').disabled = i === 0;
    playing.next.textContent = i === beats.length - 1 ? 'Try it' : 'Next';
    camera(b.cam);
  }
}
