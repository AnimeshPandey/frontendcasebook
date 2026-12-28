import { wireToggleDemo } from './_demo-utils.js';

// Thirty seconds of silence as a WAV file, so the demo plays real media without a sound.
function silentWav(seconds) {
  const rate = 8000;
  const samples = rate * seconds;
  const view = new DataView(new ArrayBuffer(44 + samples));
  const text = (at, value) => [...value].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  text(0, 'RIFF'); view.setUint32(4, 36 + samples, true); text(8, 'WAVEfmt ');
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, rate, true); view.setUint32(28, rate, true); view.setUint16(32, 1, true); view.setUint16(34, 8, true);
  text(36, 'data'); view.setUint32(40, samples, true);
  for (let i = 0; i < samples; i++) view.setUint8(44 + i, 128);
  return URL.createObjectURL(new Blob([view], { type: 'audio/wav' }));
}

export function initDemo(root) {
  const src = silentWav(30);
  let timer = 0;
  let audio = null;

  const draw = (vp, pauseOnHide) => {
    clearInterval(timer);
    if (audio) audio.pause();
    vp.innerHTML = `<div class="dk-flex dk-gap-8">
        <button type="button" class="dk-btn" data-play>Play lesson</button>
        <button type="button" class="dk-btn" data-switch>Open notes</button>
      </div>
      <div class="dk-mt-8 dk-border dk-p-8" data-panel></div>
      <p class="dk-mt-8 dk-m-0 dk-fs-13 dk-lh-15" data-notes hidden>Your notes are open. The lesson panel is hidden.</p>
      <p class="dk-mt-8 dk-fs-13 dk-lh-15">Audio: <strong role="status" data-state>paused</strong> at <span data-time>0.0</span> s.</p>`;
    const panel = vp.querySelector('[data-panel]');
    const state = vp.querySelector('[data-state]');
    const time = vp.querySelector('[data-time]');
    const switcher = vp.querySelector('[data-switch]');
    vp.querySelector('.dk-flex').style.flexWrap = 'wrap';

    audio = document.createElement('audio');
    audio.src = src;
    audio.controls = true;
    audio.loop = true;
    audio.style.maxWidth = '100%';
    panel.append(audio);

    const show = () => {
      const word = audio.paused ? 'paused' : 'playing';
      if (state.textContent !== word) state.textContent = word;
      state.className = panel.style.display === 'none' && !audio.paused ? 'dk-bad' : 'dk-ok';
      time.textContent = audio.currentTime.toFixed(1);
    };

    vp.querySelector('[data-play]').addEventListener('click', () => { audio.play().then(show, show); });
    switcher.addEventListener('click', () => {
      const hide = panel.style.display !== 'none';
      // This is what a hidden Activity does to its children.
      panel.style.display = hide ? 'none' : '';
      // This is the cleanup of a layout effect that pauses the media.
      if (hide && pauseOnHide) audio.pause();
      vp.querySelector('[data-notes]').hidden = !hide;
      switcher.textContent = hide ? 'Back to lesson' : 'Open notes';
      show();
    });
    audio.addEventListener('pause', show);
    audio.addEventListener('play', show);
    timer = setInterval(() => {
      if (!audio.isConnected) { audio.pause(); clearInterval(timer); return; }
      show();
    }, 200);
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, false),
    renderFixed: (vp) => draw(vp, true),
  });
}
