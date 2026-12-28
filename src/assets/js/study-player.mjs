// Plays the beats printed on the page over the live scene. The page stays the source.
const root = document.querySelector('[data-study]');
const scene = root?.querySelector('[data-scene]');

if (scene) {
  const { mount } = await import(`./studies/${root.dataset.study}-scene.mjs`);
  init(mount(scene));
  // A demo button that hides or is redrawn must not drop keyboard focus.
  scene.addEventListener('click', (e) => {
    const from = e.target.closest('button[data-act]');
    if (!from || (from.isConnected && !from.hidden && !from.disabled)) return;
    const again = from.ariaLabel && scene.querySelector(`[aria-label="${from.ariaLabel}"]:not(:disabled)`);
    (again || [...scene.querySelectorAll('button[data-act]')].find((b) => !b.hidden && !b.disabled))?.focus();
  });
}

function init(demo) {
  const { hero, build: buildLink } = root.dataset;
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

  const recap = root.querySelector('[data-recap]');
  const home = document.createComment('recap');
  const boxes = recap.querySelectorAll('input');
  const score = recap.querySelector('[data-score]');
  recap.addEventListener('change', () => {
    score.textContent = `Your app does ${[...boxes].filter((b) => b.checked).length} of ${boxes.length}.`;
  });

  let playing = null;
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
      dot.style.setProperty('--nth', target.querySelectorAll(':scope > .hotspot').length);
      target.append(dot);
    });
  }

  const play = root.querySelector('[data-study-play]');
  play.hidden = false;
  play.addEventListener('click', open);

  function face(mood) {
    const bend = Math.round((mood - 50) / 5);
    return `<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="21"/><path class="hair" d="M5 21 Q6 3 25 3 Q43 4 43 21 Q34 9 22 11 Q10 12 5 21 Z"/><circle class="eye" cx="17" cy="22" r="2.6"/><circle class="eye" cx="31" cy="22" r="2.6"/><path class="mouth" d="M15 33 Q24 ${33 + bend} 33 33"/></svg>`;
  }

  function casey(b, first) {
    const pose = b.pin ? 'point' : b.mood <= 40 ? 'think' : first ? 'curious' : 'talk';
    const level = window.CasebookTone?.getTone() ?? 'junior';
    return `<img src="${new URL(`../casey/${level}/${pose}.webp`, import.meta.url)}" width="56" height="56" alt="">`;
  }

  function open() {
    if (!playing) build();
    playing.stage.append(scene);
    playing.dlg.showModal();
    document.documentElement.style.overflow = 'hidden';
    go(0);
    playing.next.focus();
  }

  function leaveEnd() {
    if (home.isConnected) home.replaceWith(recap);
    playing.end.hidden = true;
    scene.hidden = false;
  }

  function build() {
    const dlg = document.createElement('dialog');
    dlg.className = 'player';
    dlg.setAttribute('aria-label', `Study: ${root.querySelector('h1').textContent}`);
    dlg.innerHTML = `
      <div class="player__top"><nav aria-label="Chapters" data-bar></nav><button type="button" data-close aria-label="Close the study">×</button></div>
      <p class="player__chapter" data-chapter></p>
      <div class="player__mood"><p aria-hidden="true">${hero}'s mood</p><div role="meter" aria-label="How ${hero} feels" aria-valuemin="0" aria-valuemax="100" data-mood><span data-fill></span></div></div>
      <div class="player__stage" data-stage><div class="player__end" data-end hidden></div></div>
      <div class="player__foot">
        <div class="player__who" data-face></div>
        <div class="player__bubble" aria-live="polite"><p><strong data-name></strong> <span data-line></span></p><small class="study-basis" data-source hidden></small><p class="study-pin" data-pinned hidden></p></div>
        <div class="player__nav">${buildLink ? `<a class="player__build" href="${buildLink}" data-built hidden>Build it yourself</a>` : ''}<button type="button" class="btn btn--ghost" data-back>Back</button><span data-count></span><button type="button" class="btn btn--primary" data-next>Next</button></div>
      </div>`;
    document.body.append(dlg);
    // The scene sits inside the dialog; its attributes must not shadow the player's.
    const q = (s) => [...dlg.querySelectorAll(s)].find((el) => !scene.contains(el));
    playing = { dlg, q, stage: q('[data-stage]'), end: q('[data-end]'), next: q('[data-next]'), i: 0 };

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
    playing.next.addEventListener('click', () => {
      if (playing.i < beats.length) return go(playing.i + 1);
      dlg.close();
      return root.querySelector('[data-study-home]').scrollIntoView();
    });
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
      leaveEnd();
      scene.style.transform = '';
      scene.querySelectorAll('.is-spot').forEach((el) => el.classList.remove('is-spot'));
      clearSpots();
      root.querySelector('[data-study-home]').append(scene);
      document.documentElement.style.overflow = '';
      play.focus({ preventScroll: true });
    });
    addEventListener('resize', () => dlg.open && playing.i < beats.length && camera(beats[playing.i].cam));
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
    if (i < 0 || i > beats.length) return;
    const { q } = playing;
    const done = i === beats.length;
    const b = beats[Math.min(i, beats.length - 1)];
    playing.i = i;

    if (done) {
      if (!home.isConnected) recap.replaceWith(home);
      playing.end.append(recap);
      playing.end.hidden = false;
      scene.hidden = true;
    } else {
      leaveEnd();
      demo.show(beats.slice(0, i + 1).flatMap((x) => x.do));
      hotspots(i);
    }

    q('[data-chapter]').textContent = done ? 'Keep these' : b.chapter;
    q('[data-bar]').querySelectorAll('button').forEach((el, c) => {
      el.setAttribute('aria-current', !done && c === b.c ? 'step' : 'false');
      el.classList.toggle('is-done', done || c < b.c);
    });
    const speaker = done || b.who === 'casey' ? 'casey' : hero;
    q('[data-name]').textContent = speaker === 'casey' ? 'Casey:' : `${hero}:`;
    q('[data-line]').textContent = done ? 'Tick what your own app already does.' : b.say;
    q('[data-pinned]').hidden = done || !b.pin;
    q('[data-pinned]').textContent = b.pin;
    q('[data-source]').hidden = done || !b.basis;
    q('[data-source]').textContent = b.basis;
    q('[data-face]').innerHTML = speaker === 'casey' ? casey(b, i === 0 || beats[i - 1]?.c !== b.c) : face(b.mood);
    q('[data-mood]').setAttribute('aria-valuenow', b.mood);
    q('[data-fill]').style.setProperty('--mood', `${b.mood}%`);
    q('[data-mood]').classList.toggle('is-low', b.mood < 50);
    q('[data-count]').textContent = done ? 'Done' : `${i + 1} / ${beats.length}`;
    q('[data-back]').disabled = i === 0;
    const built = q('[data-built]');
    if (built) built.hidden = !done;
    playing.next.textContent = done ? 'Try it yourself' : 'Next';
    if (!done) camera(b.cam);
  }
}
