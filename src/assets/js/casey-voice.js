/**
 * casey-voice.js — ES module. Opt-in TTS for current chapter + tier voice profile,
 * with captions, speed, auto-continue and lock-screen controls.
 *
 * Prefers a pre-generated audio file (Kokoro TTS, rendered at content-authoring
 * time via scripts/content/generate-voice-kokoro.py) over the browser's native
 * speechSynthesis, which the visitor's OS/browser renders inconsistently — a
 * decent neural voice on some platforms, a harsh robotic fallback on others,
 * with no control from this project either way. Falls back to speechSynthesis
 * automatically if the audio file 404s or fails to play, so this degrades
 * gracefully for any case/chapter/tone combination that hasn't been
 * pre-rendered yet.
 */
const TONE_KEY = 'casebook-tone';

function getStoredTone() {
  try {
    const t = localStorage.getItem(TONE_KEY);
    if (['junior', 'mid', 'staff'].includes(t)) return t;
  } catch (e) { /* ignore */ }
  return 'junior';
}

function getVisibleChapter() {
  const chapters = document.querySelectorAll('.case-chapter[data-chapter]');
  let best = null;
  chapters.forEach((ch) => {
    const rect = ch.getBoundingClientRect();
    const vh = window.innerHeight;
    const visible = Math.max(0, Math.min(rect.bottom, vh) - Math.max(rect.top, 0));
    const ratio = visible / Math.min(rect.height, vh);
    if (ratio >= 0.25 && (!best || ratio > best.ratio)) {
      best = { id: ch.dataset.chapter, ratio };
    }
  });
  return best ? best.id : 'hook';
}

function getVoiceProfile(tone) {
  if (window.CaseyCompanion && window.CaseyCompanion.getInteractions) {
    const cfg = window.CaseyCompanion.getInteractions();
    if (cfg && cfg.voiceProfiles && cfg.voiceProfiles[tone]) {
      return cfg.voiceProfiles[tone];
    }
  }
  return { rate: 0.95, pitch: 1.05 };
}

const pref = (k, d) => (window.CasebookPrefs ? window.CasebookPrefs.get(k) : d);

function canUseVoice() {
  if (pref('voice', true) === false) return false;
  if (window.CaseyCompanion && window.CaseyCompanion.shouldShowCaseyBehavior) {
    return window.CaseyCompanion.shouldShowCaseyBehavior('voice');
  }
  return true;
}

function sentences(text) {
  return (text.match(/[^.!?]+[.!?]+["')\]]*\s*|[^.!?]+$/g) || [text]).map((s) => s.trim()).filter(Boolean);
}

function initCaseyVoice() {
  const dataEl = document.getElementById('casey-data');
  if (!dataEl) return;

  let caseyData;
  try {
    caseyData = JSON.parse(dataEl.textContent);
  } catch (e) {
    return;
  }

  const voiceBtns = document.querySelectorAll('.casey-coach__voice');
  if (!voiceBtns.length) return;
  const continuousBtns = document.querySelectorAll('.casey-coach__voice-all');
  const captions = Array.from(document.querySelectorAll('.casey-coach__bubble')).map((bubble) => {
    const el = document.createElement('p');
    el.className = 'casey-coach__caption';
    el.setAttribute('aria-hidden', 'true');
    el.hidden = true;
    bubble.after(el);
    return el;
  });
  let lines = [];
  let lineIndex = -1;
  let currentChapter = null;

  let speaking = false;
  // Ordered chapter ids still queued for "listen to whole case" playback,
  // or null when not in continuous mode. Deliberately NOT touched by the
  // shared stop() below — stop() runs at the top of every speak() call
  // too, including the ones this module makes internally to advance from
  // one queued chapter to the next, so if stop() cleared this the queue
  // would wipe itself after exactly one chapter every time.
  let continuousChapters = null;
  const audioEl = new Audio();
  audioEl.preload = 'none';
  // Bumped on every stop()/speak() so a stale async callback from a
  // superseded attempt (e.g. play()'s promise rejecting with AbortError
  // because stop() paused/cleared src while it was still pending) can
  // recognize it's no longer current and no-op instead of re-flipping
  // playback state after the fact. Continuous playback reuses this same
  // token for its own cancellation: a stale "chapter N finished, advance
  // to N+1" callback checks it exactly like the single-chapter path does,
  // so stop() (from either the per-chapter or continuous-play button)
  // halts the whole sequence, not just the chapter in flight.
  let playToken = 0;

  function getChapterVoice(chapter, tone) {
    if (!caseyData?.voice?.sections) return null;
    const section =
      caseyData.voice.sections.find((s) => s.chapter === chapter) ||
      caseyData.voice.sections[0];
    return section ? section[tone] || section.junior || null : null;
  }

  function audioUrlFor(chapter, tone) {
    if (!caseyData?.slug) return null;
    const pathPrefix = document.documentElement.dataset.pathPrefix || '/';
    return `${pathPrefix}assets/casey/voice/${caseyData.slug}/${chapter}-${tone}.mp3`;
  }

  function setSpeaking(active) {
    speaking = active;
    voiceBtns.forEach((btn) => {
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      btn.setAttribute('aria-label', active ? 'Stop Casey voice' : 'Listen with Casey (text-to-speech)');
      const hidden = btn.querySelector('.visually-hidden');
      if (hidden) hidden.textContent = active ? 'Stop' : 'Listen with Casey';
    });
  }

  function showLine(i) {
    if (i === lineIndex || !lines[i]) return;
    lineIndex = i;
    captions.forEach((c) => { c.textContent = lines[i]; c.hidden = false; });
  }

  // ponytail: sentence timing is estimated from text length; per-word timings would need forced alignment.
  function lineAt(fraction) {
    const total = lines.reduce((n, l) => n + l.length, 0);
    let acc = 0;
    for (let i = 0; i < lines.length; i++) {
      acc += lines[i].length;
      if (acc / total >= fraction) return i;
    }
    return lines.length - 1;
  }

  function markChapter(chapter) {
    document.querySelectorAll('.case-chapter--voiced').forEach((el) => el.classList.remove('case-chapter--voiced'));
    currentChapter = chapter;
    if (!chapter) return;
    const el = document.querySelector('.case-chapter[data-chapter="' + chapter + '"]');
    if (el) el.classList.add('case-chapter--voiced');
  }

  function clearCaption() {
    lines = [];
    lineIndex = -1;
    captions.forEach((c) => { c.hidden = true; c.textContent = ''; });
    markChapter(null);
  }

  function setMediaSession(chapter) {
    if (!('mediaSession' in navigator) || !window.MediaMetadata) return;
    const h = document.querySelector('.case-chapter[data-chapter="' + chapter + '"] h2');
    const h1 = document.querySelector('h1');
    navigator.mediaSession.metadata = new MediaMetadata({
      title: h ? h.textContent.trim() : chapter,
      artist: 'Casey',
      album: h1 ? h1.textContent.trim() : 'The Frontend Casebook',
      artwork: [{ src: '/brand/casey-icon-512.png', sizes: '512x512', type: 'image/png' }],
    });
  }

  function stop() {
    playToken++;
    if (window.speechSynthesis) window.speechSynthesis.cancel();
    clearCaption();
    if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'none';
    // Clear the handlers before touching src: removing src from a
    // playing/loading <audio> element fires an async error event, which
    // would otherwise trigger the speechSynthesis fallback on every
    // intentional stop, immediately re-flipping speaking back to true.
    audioEl.onerror = null;
    audioEl.onended = null;
    audioEl.pause();
    audioEl.removeAttribute('src');
    setSpeaking(false);
    document.dispatchEvent(new CustomEvent('casey-voice-stop'));
  }

  function speakWithSynthesis(text, tone, token, onEnded) {
    const profile = getVoiceProfile(tone);
    if (!window.speechSynthesis) return;
    const utt = new SpeechSynthesisUtterance(text);
    const starts = [];
    lines.reduce((n, l) => { starts.push(text.indexOf(l, n)); return text.indexOf(l, n) + l.length; }, 0);
    utt.onboundary = (e) => {
      if (token !== playToken) return;
      let i = 0;
      while (i + 1 < starts.length && starts[i + 1] !== -1 && starts[i + 1] <= e.charIndex) i++;
      showLine(i);
    };
    utt.rate = (profile.rate ?? 0.95) * pref('speed', 1);
    utt.pitch = profile.pitch ?? 1.05;
    utt.onend = () => {
      if (token !== playToken) return;
      setSpeaking(false);
      clearCaption();
      document.dispatchEvent(new CustomEvent('casey-voice-stop'));
      if (onEnded) onEnded();
    };
    utt.onerror = () => {
      if (token !== playToken) return;
      setSpeaking(false);
      document.dispatchEvent(new CustomEvent('casey-voice-stop'));
    };
    setSpeaking(true);
    document.dispatchEvent(new CustomEvent('casey-voice-start'));
    window.speechSynthesis.speak(utt);
  }

  // onEnded fires only on a genuine natural completion (audio file ended,
  // or speechSynthesis utterance ended) for THIS call's token — never on
  // error or on an interrupting stop()/newer speak() — which is exactly
  // the signal continuous playback needs to safely advance to the next
  // chapter without racing a cancellation.
  function speak(text, tone, chapter, onEnded) {
    if (!text) return;
    stop();
    const callToken = playToken;
    lines = sentences(text);
    markChapter(chapter);
    showLine(0);
    setMediaSession(chapter);

    const audioUrl = audioUrlFor(chapter, tone);
    if (!audioUrl) {
      speakWithSynthesis(text, tone, callToken, onEnded);
      return;
    }

    // Pre-generated audio first (consistent quality, not dependent on the
    // visitor's OS/browser TTS engine) — fall back to speechSynthesis for
    // any case/chapter/tone that hasn't been pre-rendered yet, or if the
    // file fails to load/decode for any reason.
    //
    // play() returns a promise that can reject (AbortError) if stop() runs
    // while it's still pending — clearing onerror/onended in stop() doesn't
    // stop that rejection from reaching .catch() below, so both the error
    // handler and the catch capture this call's token and bail out if
    // stop() (or a newer speak()) has since made them stale.
    const thisToken = ++playToken;
    let fellBack = false;
    const onAudioError = () => {
      if (fellBack || thisToken !== playToken) return;
      fellBack = true;
      speakWithSynthesis(text, tone, thisToken, onEnded);
    };
    audioEl.onerror = onAudioError;
    audioEl.onended = () => {
      if (thisToken !== playToken) return;
      setSpeaking(false);
      clearCaption();
      document.dispatchEvent(new CustomEvent('casey-voice-stop'));
      if (onEnded) onEnded();
    };
    audioEl.src = audioUrl;
    audioEl.defaultPlaybackRate = audioEl.playbackRate = pref('speed', 1);
    setSpeaking(true);
    document.dispatchEvent(new CustomEvent('casey-voice-start', { detail: { chapter, audio: audioEl } }));
    audioEl.play().catch(onAudioError);
  }

  function setContinuousUi(active) {
    continuousBtns.forEach((btn) => {
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      btn.setAttribute('aria-label', active ? 'Stop listening to whole case' : 'Listen to whole case');
      btn.classList.toggle('casey-coach__voice-all--active', active);
    });
  }

  // Called whenever playback starts from a source OTHER than the
  // continuous queue itself (the per-chapter button, a tone/color change,
  // etc.) so an in-progress "listen to whole case" run doesn't keep
  // running invisibly with its button still showing "active".
  function interruptContinuous() {
    if (continuousChapters === null) return;
    continuousChapters = null;
    setContinuousUi(false);
  }

  function playNextContinuous(tone) {
    if (!continuousChapters || !continuousChapters.length) {
      continuousChapters = null;
      setContinuousUi(false);
      return;
    }
    const chapter = continuousChapters.shift();
    const text = getChapterVoice(chapter, tone);
    if (!text) {
      playNextContinuous(tone);
      return;
    }
    const chapterEl = document.querySelector('.case-chapter[data-chapter="' + chapter + '"]');
    if (chapterEl && !document.documentElement.classList.contains('casebook--reduce-motion')) {
      chapterEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    // speak() calls stop() internally at its own start on every chapter
    // transition — that's expected and fine, it only clears audio/synth
    // state and bumps playToken, never continuousChapters (see the
    // declaration above for why that split matters).
    speak(text, tone, chapter, () => playNextContinuous(tone));
  }

  function voiceChaptersForTone(tone) {
    const sections = (caseyData && caseyData.voice && caseyData.voice.sections) || [];
    const order = Array.from(document.querySelectorAll('.case-chapter[data-chapter]'))
      .map((el) => el.dataset.chapter);
    return order.filter((chapter) => {
      const section = sections.find((s) => s.chapter === chapter);
      return section && (section[tone] || section.junior);
    });
  }

  voiceBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      // setSpeaking() flips every .casey-coach__voice button's state
      // whenever ANY playback is active, including chapters driven by the
      // continuous queue — so `speaking` alone can't tell this click apart
      // from "stop the sequence I'm mid-way through". Check continuous
      // mode first and treat a click here as "stop everything" for it,
      // same as clicking the continuous button itself would.
      if (continuousChapters !== null) {
        stop();
        interruptContinuous();
        return;
      }
      if (speaking) {
        stop();
        return;
      }
      const tone = getStoredTone();
      const chapter = getVisibleChapter();
      if (pref('autoNext', false)) {
        const all = voiceChaptersForTone(tone);
        const from = all.indexOf(chapter);
        if (from !== -1 && from < all.length - 1) {
          continuousChapters = all.slice(from);
          setContinuousUi(true);
          playNextContinuous(tone);
          return;
        }
      }
      const text = getChapterVoice(chapter, tone);
      speak(text, tone, chapter);
    });
  });

  audioEl.addEventListener('timeupdate', () => {
    if (lines.length && audioEl.duration) showLine(lineAt(audioEl.currentTime / audioEl.duration));
  });
  audioEl.addEventListener('play', () => { if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'playing'; });
  audioEl.addEventListener('pause', () => { if ('mediaSession' in navigator && speaking) navigator.mediaSession.playbackState = 'paused'; });

  function skipToNext() {
    if (!currentChapter) return;
    const tone = getStoredTone();
    if (continuousChapters !== null) {
      playNextContinuous(tone);
      return;
    }
    const all = voiceChaptersForTone(tone);
    const next = all[all.indexOf(currentChapter) + 1];
    if (next) speak(getChapterVoice(next, tone), tone, next);
  }

  if ('mediaSession' in navigator) {
    const actions = {
      play: () => audioEl.play().catch(() => {}),
      pause: () => audioEl.pause(),
      stop: () => { stop(); interruptContinuous(); },
      nexttrack: skipToNext,
    };
    Object.keys(actions).forEach((a) => {
      try { navigator.mediaSession.setActionHandler(a, actions[a]); } catch (e) { /* unsupported action */ }
    });
  }

  function syncAvailability() {
    const on = canUseVoice();
    if (!on && (speaking || continuousChapters !== null)) {
      stop();
      interruptContinuous();
    }
    voiceBtns.forEach((btn) => { btn.hidden = !on; });
    const eligible = on && voiceChaptersForTone(getStoredTone()).length > 1;
    continuousBtns.forEach((btn) => { btn.hidden = !eligible; });
  }

  if (continuousBtns.length) {
    continuousBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        if (continuousChapters !== null) {
          stop();
          continuousChapters = null;
          setContinuousUi(false);
          return;
        }
        const tone = getStoredTone();
        const chapters = voiceChaptersForTone(tone);
        if (!chapters.length) return;
        continuousChapters = chapters;
        setContinuousUi(true);
        playNextContinuous(tone);
      });
    });
  }

  document.addEventListener('casebook-tone-change', () => {
    stop();
    interruptContinuous();
    syncAvailability();
  });
  document.addEventListener('casebook-color-change', () => stop());
  document.addEventListener('casey-companion-event', (e) => {
    if (e.detail && e.detail.type === 'casey-intensity-change') {
      stop();
      syncAvailability();
    }
  });
  let talkData = null;
  let talkRaf = 0;
  let talkFrames = [];
  const caseyUrl = (img, pose, tier) => img.src.replace(/\/(junior|mid|staff)\/[^/?]+\.(png|webp)/, (m, t, ext) => `/${tier || t}/${pose}.${ext}`);
  const headImg = (f) => f.querySelector('img.casey-avatar-frame__img');
  function talkOff(keepHead) {
    cancelAnimationFrame(talkRaf);
    talkRaf = 0;
    talkFrames.forEach((f) => {
      f.style.removeProperty('--casey-talk');
      if (keepHead === true) return;
      f.classList.remove('casey-talking');
      const img = headImg(f);
      const url = img && caseyUrl(img, f.closest('[data-casey-state]')?.dataset.caseyState || 'idle', f.dataset.caseyTier);
      if (url && img.src !== url) img.src = url;
    });
    if (keepHead !== true) talkFrames = [];
  }
  function envelope(audio) {
    const pathPrefix = document.documentElement.dataset.pathPrefix || '/';
    talkData = talkData || fetch(`${pathPrefix}assets/casey/talk/${caseyData.slug}.json`).then((r) => r.json()).catch(() => ({}));
    const key = (audio.currentSrc || audio.src).split('/').pop().replace(/\.mp3.*$/, '');
    return talkData.then((d) => d[key] || null);
  }
  function talk(level) {
    talkFrames = [...document.querySelectorAll('.casey-coach__avatar-frame')];
    talkFrames.forEach((f) => {
      f.classList.add('casey-talking');
      const img = headImg(f);
      if (img) new Image().src = caseyUrl(img, 'talk', f.dataset.caseyTier);
    });
    let smooth = 0;
    let open = null;
    const tick = () => {
      smooth += (level() - smooth) * 0.5;
      const o = open ? smooth > 0.2 : smooth > 0.35;
      talkFrames.forEach((f) => {
        f.style.setProperty('--casey-talk', smooth.toFixed(3));
        const img = headImg(f);
        const url = img && caseyUrl(img, o ? 'talk' : 'idle', f.dataset.caseyTier);
        if (o !== open && url && img.src !== url) img.src = url;
      });
      open = o;
      talkRaf = requestAnimationFrame(tick);
    };
    talkRaf = requestAnimationFrame(tick);
  }
  document.addEventListener('casey-voice-start', async (e) => {
    const canTalk = pref('talking', true) && !document.documentElement.classList.contains('casebook--reduce-motion');
    talkOff(canTalk);
    if (!canTalk) return;
    const audio = e.detail && e.detail.audio;
    if (!audio) {
      const t0 = performance.now();
      talk(() => 0.45 + 0.4 * Math.sin((performance.now() - t0) / 35));
      return;
    }
    const token = playToken;
    const env = caseyData?.slug ? await envelope(audio) : null;
    if (token !== playToken) return;
    if (!env) return talkOff();
    talk(() => (audio.paused ? 0 : parseInt(env[Math.floor(audio.currentTime * 20)] || '0', 16) / 15));
  });
  document.addEventListener('casey-voice-stop', () => talkOff());

  document.addEventListener('casebook-prefs-change', (e) => {
    const key = e.detail && e.detail.key;
    if ((key === 'talking' || key === 'motion') && talkRaf) talkOff();
    if (key === 'voice') syncAvailability();
    if (key === 'speed') audioEl.playbackRate = audioEl.defaultPlaybackRate = pref('speed', 1);
  });
  syncAvailability();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initCaseyVoice);
} else {
  initCaseyVoice();
}
