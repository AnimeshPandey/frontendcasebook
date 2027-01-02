/**
 * casey-companion-prefs.js — Casey settings panel: tier, intensity, progress, voice, motion, file export.
 */
(function initCaseyCompanionPrefs() {
  'use strict';

  var STORAGE_KEY = 'casebook-companion-v1';
  var TIER_LABELS = {
    junior: 'Casey, junior dev',
    mid: 'Casey, mid-level dev',
    staff: 'Casey, staff engineer',
  };
  var TIER_HINTS = {
    junior: 'Explains concepts from scratch.',
    mid: 'Assumes React familiarity.',
    staff: 'Digs into production measurement and tradeoffs.',
  };
  var INTENSITY_HINTS = {
    full: 'Hints, motion and optional voice.',
    quiet: 'No rotation or confetti.',
    off: 'Avatar only.',
  };

  function loadState() {
    if (window.CaseyCompanion && window.CaseyCompanion.getState) {
      return window.CaseyCompanion.getState();
    }
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    } catch (e) {
      return {};
    }
  }

  // Written into the panel at build time, so every page knows it.
  function liveTotal() {
    var el = document.querySelector('[data-live-total]');
    return (el && parseInt(el.getAttribute('data-live-total'), 10)) || 0;
  }

  function liveCompleted(state) {
    var completed = state.casesCompleted || [];
    var el = document.getElementById('hub-live-cases');
    if (!el) return completed.length;
    try {
      var d = JSON.parse(el.textContent);
      var slugs = (d.cases || []).map(function (c) { return c.slug; });
      if (!slugs.length) return completed.length;
      return completed.filter(function (s) { return slugs.indexOf(s) !== -1; }).length;
    } catch (e) {
      return completed.length;
    }
  }

  function saveIntensity(value) {
    var state = loadState();
    state.caseyIntensity = value;
    if (window.CaseyCompanion && window.CaseyCompanion.saveState) {
      window.CaseyCompanion.saveState(state);
    } else {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      } catch (e) { /* ignore */ }
    }
    document.dispatchEvent(
      new CustomEvent('casey-companion-event', {
        detail: { type: 'casey-intensity-change', state: state },
      })
    );
  }

  function milestoneRows(state) {
    var rows = [
      { id: 'first-case-completed', label: 'First case completed', short: 'First case', stamp: 'first-case' },
      { id: 'five-cases', label: 'Five cases completed', short: '5 cases', stamp: 'five-cases' },
      { id: 'ten-cases', label: 'Ten cases completed', short: '10 cases', stamp: 'streak' },
      { id: 'twenty-cases', label: 'Twenty cases completed', short: '20 cases', stamp: 'streak' },
      { id: 'hub-visit', label: 'Visited the hub', short: 'Hub visit', stamp: 'interview' },
    ];
    var ms = state.milestones || [];
    var assetBase = (document.documentElement.dataset.assetBase || '/assets/casey/').replace(/\/?$/, '/');
    return rows
      .map(function (r) {
        var done = ms.indexOf(r.id) !== -1;
        var stamp = assetBase + 'brand/milestones/' + r.stamp + '.svg';
        return (
          '<li class="casey-milestone' + (done ? ' casey-milestone--done' : '') + '">' +
          '<img class="casey-milestone__stamp" src="' + stamp + '" width="32" height="32" alt="" />' +
          '<span class="casey-milestone__label" aria-hidden="true">' + r.short + '</span>' +
          '<span class="visually-hidden">' + r.label + (done ? ', earned' : ', not yet earned') + '</span>' +
          '</li>'
        );
      })
      .join('');
  }

  function panelPose(intensity) {
    if (intensity === 'off') return 'sleep';
    return 'idle';
  }

  function updatePanelAvatar(root, tier, intensity) {
    var img = root.querySelector('[data-casey-panel-avatar]');
    if (!img || !window.CaseyCompanion || !window.CaseyCompanion.setImgPose) return;
    var assetBase = document.documentElement.dataset.assetBase || '/assets/casey/';
    window.CaseyCompanion.setImgPose(img, assetBase, 'webp', tier, panelPose(intensity), {
      alt: 'Casey preview',
    });
    var wrap = root.querySelector('[data-casey-panel-avatar-wrap]');
    if (wrap) wrap.dataset.caseyTier = tier;
  }

  function updatePanelLabels(root, tier) {
    var label = root.querySelector('[data-casey-panel-tier-label]');
    if (label) {
      if (window.CaseyCompanion && window.CaseyCompanion.getInteractions) {
        var cfg = window.CaseyCompanion.getInteractions();
        if (cfg && cfg.tierLabels && cfg.tierLabels[tier]) {
          label.textContent = cfg.tierLabels[tier];
          return;
        }
      }
      label.textContent = TIER_LABELS[tier] || TIER_LABELS.junior;
    }
  }

  function updateProgress(root) {
    var el = root.querySelector('[data-casey-panel-progress]');
    if (!el) return;
    var state = loadState();
    var total = liveTotal();
    var done = liveCompleted(state);
    el.textContent = done + ' of ' + total + ' live cases completed';
  }

  var prefs = window.CasebookPrefs;
  // Progress and settings only: Pro and sign-in keys must never come from a file.
  var EXPORT_KEYS = ['casebook-companion-v1', 'casebook-tone', 'casebook-prefs-v1', 'casebook-interview-v1', 'casebook-visited', 'hub-onboarding-tour', 'theme',
    'casebook-book-v1', 'casebook-book-plan-weeks', 'casebook-quiz-v1', 'casebook-questions-v1', 'casebook-predict-v1', 'casebook-challenges-v1', 'casebook-plan-v1',
    'casebook-spot-v1', 'casebook-adr-draft-v1', 'casebook-dsa-v1', 'casebook-drills-v1'];

  function systemReduces() {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function updateMotionStatus(root) {
    var el = root.querySelector('[data-casey-panel-motion-status]');
    if (!el || !prefs) return;
    el.textContent = systemReduces() && prefs.get('motion') !== 'reduce'
      ? 'Your device asks for reduced motion, so this stays on.'
      : '';
  }

  function syncPrefControls(root) {
    if (!prefs) return;
    var p = prefs.all();
    root.querySelectorAll('[data-casebook-pref]').forEach(function (el) {
      var k = el.getAttribute('data-casebook-pref');
      var on = el.hasAttribute('data-on') ? p[k] === el.getAttribute('data-on') || (k === 'motion' && systemReduces())
        : el.hasAttribute('data-value') ? String(p[k]) === el.getAttribute('data-value') : p[k] === true;
      el.setAttribute('aria-checked', on ? 'true' : 'false');
      el.disabled = (k === 'motion' && systemReduces() && p[k] !== 'reduce') || ((k === 'autoNext' || k === 'speed' || k === 'talking') && !p.voice);
    });
    updateMotionStatus(root);
  }

  var audioCtx = null;
  var SOUNDS = {
    complete: [[1318.5, 0, 0.5], [1975.5, 0.09, 0.6]],
    milestone: [[1046.5, 0, 0.3], [1318.5, 0.1, 0.3], [1568, 0.2, 0.3], [2093, 0.3, 0.7]],
  };

  function playSound(name) {
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC || !prefs || !prefs.get('sounds') || !SOUNDS[name] || loadState().caseyIntensity === 'off') return;
    audioCtx = audioCtx || new AC();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    var now = audioCtx.currentTime + 0.02;
    SOUNDS[name].forEach(function (n) {
      var o = audioCtx.createOscillator();
      var g = audioCtx.createGain();
      o.frequency.value = n[0];
      g.gain.setValueAtTime(0.0001, now + n[1]);
      g.gain.exponentialRampToValueAtTime(0.08, now + n[1] + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, now + n[1] + n[2]);
      o.connect(g);
      g.connect(audioCtx.destination);
      o.start(now + n[1]);
      o.stop(now + n[1] + n[2] + 0.05);
    });
  }
  window.CaseySounds = { play: playSound };

  document.addEventListener('pointerdown', function (e) {
    var el = e.target.closest && e.target.closest('.casey-avatar-frame, .casey-panel__trigger');
    if (!el) return;
    el.classList.add('casey-squish');
    var up = function () {
      el.classList.remove('casey-squish');
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    };
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  });

  function bindPrefControls(root) {
    if (!prefs) return;
    root.querySelectorAll('[data-casebook-pref]').forEach(function (el) {
      el.addEventListener('click', function () {
        var k = el.getAttribute('data-casebook-pref');
        var v = el.getAttribute('data-value');
        var onVal = el.getAttribute('data-on');
        if (onVal !== null) prefs.set(k, prefs.get(k) === onVal ? el.getAttribute('data-off') : onVal);
        else if (v === null) prefs.set(k, !prefs.get(k));
        else prefs.set(k, k === 'speed' ? parseFloat(v) : v);
        if (k === 'sounds') playSound('complete');
      });
    });
  }

  function fileStatus(root, text) {
    var el = root.querySelector('[data-casebook-file-status]');
    if (el) el.textContent = text;
  }

  // Kept outside EXPORT_KEYS: it describes this device, not the reader's progress.
  var SAVED_KEY = 'casebook-saved-file';

  function showLastSave(root) {
    var el = root.querySelector('[data-casebook-last-save]');
    if (!el) return;
    var day = null;
    try { day = localStorage.getItem(SAVED_KEY); } catch (e) { /* storage is off */ }
    var date = day ? new Date(day + 'T00:00:00') : null;
    el.textContent = date && !isNaN(date)
      ? 'Last saved to a file on ' + date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) + '.'
      : 'Not saved to a file from this browser yet.';
  }

  // Asking is a choice for the reader: Firefox answers it with a permission prompt.
  function bindKeep(root) {
    var row = root.querySelector('[data-casebook-keep-row]');
    var status = root.querySelector('[data-casebook-keep-status]');
    var store = navigator.storage;
    if (!row || !status || !store || !store.persist || !store.persisted) return;
    var kept = 'This browser has agreed not to clear it when space runs low.';
    store.persisted().then(function (yes) {
      if (yes) status.textContent = kept;
      else row.hidden = false;
    }, function () { /* storage is off: leave the button hidden */ });
    row.querySelector('button').addEventListener('click', function () {
      store.persist().then(function (yes) {
        row.hidden = yes;
        status.textContent = yes ? kept : 'The browser said no. Save a file to be safe.';
      }, function () { status.textContent = 'This browser could not answer. Save a file to be safe.'; });
    });
  }

  function exportProgress(root) {
    var data = {};
    EXPORT_KEYS.forEach(function (k) {
      try {
        var v = localStorage.getItem(k);
        if (v !== null) data[k] = v;
      } catch (e) { /* ignore */ }
    });
    var day = new Date().toISOString().slice(0, 10);
    var blob = new Blob([JSON.stringify({ app: 'frontendcasebook', version: 1, savedAt: new Date().toISOString(), data: data }, null, 2)], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'casebook-progress-' + day + '.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
    try {
      var now = new Date();
      localStorage.setItem(SAVED_KEY, [now.getFullYear(), now.getMonth() + 1, now.getDate()].map(function (n) { return String(n).padStart(2, '0'); }).join('-'));
    } catch (e) { /* storage is off */ }
    showLastSave(root);
    fileStatus(root, 'Saved. Load this file on your other device.');
  }

  // Browsers give a site about 5 MB of localStorage. One key, the challenges with their run history, passes 100 KB.
  var MAX_VALUE = 2000000;
  var MAX_FILE = 5000000;

  function tooLarge(root) { fileStatus(root, 'That file is too large to be a progress file. Nothing here changed.'); }

  function parseProgressFile(text) {
    var file = JSON.parse(text);
    if (!file || file.app !== 'frontendcasebook' || file.version !== 1 || typeof file.data !== 'object' || !file.data) {
      throw new Error('not a Casebook progress file');
    }
    var out = {};
    EXPORT_KEYS.forEach(function (k) {
      var v = file.data[k];
      if (typeof v !== 'string') return;
      // Refuse the whole file: loading the rest would delete this key and not bring it back.
      if (v.length > MAX_VALUE) throw new RangeError('too large');
      if (/-(v1|weeks)$/.test(k)) JSON.parse(v);
      out[k] = v;
    });
    if (!Object.keys(out).length) throw new Error('empty');
    return { data: out, savedAt: typeof file.savedAt === 'string' ? file.savedAt.slice(0, 10) : '' };
  }

  function importProgress(root, input) {
    var f = input.files && input.files[0];
    input.value = '';
    if (!f) return;
    if (f.size > MAX_FILE) { tooLarge(root); return; }
    f.text().then(function (text) {
      var parsed;
      try { parsed = parseProgressFile(text); } catch (e) {
        if (e instanceof RangeError) { tooLarge(root); return; }
        fileStatus(root, 'That isn’t a Casebook progress file.');
        return;
      }
      if (!window.confirm('Replace the progress on this device with the file' + (parsed.savedAt ? ' saved on ' + parsed.savedAt : '') + '?')) return;
      var before = {};
      try {
        EXPORT_KEYS.forEach(function (k) { before[k] = localStorage.getItem(k); localStorage.removeItem(k); });
        Object.keys(parsed.data).forEach(function (k) { localStorage.setItem(k, parsed.data[k]); });
      } catch (e) {
        // A full or blocked store: put back what was here.
        try {
          Object.keys(parsed.data).forEach(function (k) { localStorage.removeItem(k); });
          Object.keys(before).forEach(function (k) { if (before[k] !== null) localStorage.setItem(k, before[k]); });
        } catch (again) { /* storage is off */ }
        fileStatus(root, 'This browser blocked saving. Check that site storage is allowed.');
        return;
      }
      window.location.reload();
    });
  }

  window.CasebookProgressFile = { parse: parseProgressFile, keys: EXPORT_KEYS };

  function bindPanel(root) {
    if (!root || root.dataset.caseyPanelBound === '1') return;
    root.dataset.caseyPanelBound = '1';
    showLastSave(root);
    bindKeep(root);

    var state = loadState();
    var currentTier = window.CasebookTone ? window.CasebookTone.getTone() : 'junior';
    var currentIntensity = state.caseyIntensity || 'full';

    root.querySelectorAll('[data-casey-panel-tier]').forEach(function (btn) {
      var val = btn.getAttribute('data-casey-panel-tier');
      btn.setAttribute('aria-checked', val === currentTier ? 'true' : 'false');
      btn.addEventListener('click', function () {
        if (window.CasebookTone) window.CasebookTone.setTone(val);
      });
    });

    root.querySelectorAll('[data-casey-intensity]').forEach(function (btn) {
      var val = btn.getAttribute('data-casey-intensity');
      btn.setAttribute('aria-checked', val === currentIntensity ? 'true' : 'false');
      btn.addEventListener('click', function () {
        saveIntensity(val);
        root.querySelectorAll('[data-casey-intensity]').forEach(function (b) {
          b.setAttribute('aria-checked', b.getAttribute('data-casey-intensity') === val ? 'true' : 'false');
        });
        updatePanelAvatar(root, window.CasebookTone ? window.CasebookTone.getTone() : currentTier, val);
        setHint(root, '[data-casey-panel-intensity-hint]', INTENSITY_HINTS[val]);
      });
    });

    bindPrefControls(root);
    var exportBtn = root.querySelector('[data-casebook-export]');
    var importBtn = root.querySelector('[data-casebook-import]');
    var importInput = root.querySelector('[data-casebook-import-input]');
    if (exportBtn) exportBtn.addEventListener('click', function () { exportProgress(root); });
    if (importBtn && importInput) {
      importBtn.addEventListener('click', function () { importInput.click(); });
      importInput.addEventListener('change', function () { importProgress(root, importInput); });
    }

    var resetBtn = root.querySelector('[data-casey-reset]');
    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        var signedIn = window.CasebookAuth && window.CasebookAuth.load();
        if (!window.confirm(signedIn ? 'Reset Casey memory and progress in your account, on all your devices?' : 'Reset Casey memory and progress on this device?')) return;
        if (window.CaseyCompanion && window.CaseyCompanion.resetCompanion) {
          window.CaseyCompanion.resetCompanion();
        }
        refreshPanel(root);
      });
    }

    refreshPanel(root);
  }

  function syncTriggerAvatar(tier, intensity) {
    var img = document.querySelector('[data-casey-trigger-avatar]');
    if (!img || !window.CaseyCompanion || !window.CaseyCompanion.setImgPose) return;
    var assetBase = document.documentElement.dataset.assetBase || '/assets/casey/';
    var pose = intensity === 'off' ? 'sleep' : 'idle';
    window.CaseyCompanion.setImgPose(img, assetBase, 'webp', tier, pose, { alt: '' });
  }

  function setHint(root, sel, text) {
    var el = root.querySelector(sel);
    if (el && text) el.textContent = text;
  }

  function refreshPanel(root) {
    var state = loadState();
    var tier = window.CasebookTone ? window.CasebookTone.getTone() : 'junior';
    var intensity = state.caseyIntensity || 'full';
    updatePanelLabels(root, tier);
    setHint(root, '[data-casey-panel-tier-hint]', TIER_HINTS[tier]);
    setHint(root, '[data-casey-panel-intensity-hint]', INTENSITY_HINTS[intensity]);
    updatePanelAvatar(root, tier, intensity);
    updateProgress(root);
    syncPrefControls(root);
    var list = root.querySelector('[data-casey-milestones]');
    if (list) list.innerHTML = milestoneRows(state);
    root.querySelectorAll('[data-casey-panel-tier]').forEach(function (btn) {
      btn.setAttribute('aria-checked', btn.getAttribute('data-casey-panel-tier') === tier ? 'true' : 'false');
    });
    root.querySelectorAll('[data-casey-intensity]').forEach(function (btn) {
      btn.setAttribute(
        'aria-checked',
        btn.getAttribute('data-casey-intensity') === intensity ? 'true' : 'false'
      );
    });
    syncTriggerAvatar(tier, intensity);
  }

  function wirePanels() {
    document.querySelectorAll('[data-casey-prefs-root]').forEach(bindPanel);
  }

  document.addEventListener('casebook-tone-change', function () {
    document.querySelectorAll('[data-casey-prefs-root]').forEach(refreshPanel);
  });

  document.addEventListener('casey-companion-event', function () {
    document.querySelectorAll('[data-casey-prefs-root]').forEach(refreshPanel);
  });

  document.addEventListener('casebook-prefs-change', function () {
    document.querySelectorAll('[data-casey-prefs-root]').forEach(syncPrefControls);
  });

  function wireCaseyPrefsPopover() {
    var btn = document.getElementById('casebook-prefs-btn');
    var menu = document.getElementById('casebook-prefs-menu');
    if (!btn || !menu || !window.PrefsChrome || !window.PrefsChrome.PopoverMenu) return;
    var api = window.PrefsChrome.PopoverMenu(btn, menu, {
      onOpen: function () {
        menu.scrollTop = 0;
        document.querySelectorAll('[data-casey-prefs-root]').forEach(refreshPanel);
      },
    });
    if (!api) return;
    var closeBtn = menu.querySelector('[data-casey-panel-close]');
    if (closeBtn) closeBtn.addEventListener('click', api.close);
    document.querySelectorAll('[data-casey-open-settings]').forEach(function (opener) {
      opener.addEventListener('click', function (e) {
        e.stopPropagation();
        var hamburger = document.getElementById('hamburger');
        var inDrawer = !!opener.closest('#mobile-nav');
        if (inDrawer) hamburger.click();
        api.open();
        api.entry.returnTo = inDrawer ? hamburger : document.querySelector('.casey-coach__toggle[aria-controls="mobile-casey-more"]');
      });
    });
    bindSwipeToClose(menu, api.close);
  }

  function bindSwipeToClose(menu, close) {
    var grab = menu.querySelector('[data-casey-panel-grab]');
    if (!grab) return;
    var startY = null;
    var dy = 0;
    grab.addEventListener('touchstart', function (e) {
      if (menu.scrollTop > 0 || e.touches.length !== 1) return;
      startY = e.touches[0].clientY;
      dy = 0;
    }, { passive: true });
    grab.addEventListener('touchmove', function (e) {
      if (startY === null) return;
      dy = Math.max(0, e.touches[0].clientY - startY);
      menu.style.transform = 'translateY(' + dy + 'px)';
    }, { passive: true });
    grab.addEventListener('touchend', function () {
      if (startY === null) return;
      startY = null;
      menu.style.transform = '';
      if (dy > 80) close();
    });
  }

  function boot() {
    wirePanels();
    wireCaseyPrefsPopover();
    if (window.CasebookTone) window.CasebookTone.syncUI();
    var state = loadState();
    syncTriggerAvatar(
      window.CasebookTone ? window.CasebookTone.getTone() : 'junior',
      state.caseyIntensity || 'full'
    );
    // Badges are fetched only when the panel opens; warm them so they never paint blank.
    var warm = function () {
      var base = (document.documentElement.dataset.assetBase || '/assets/casey/').replace(/\/?$/, '/');
      ['first-case', 'five-cases', 'streak', 'interview'].forEach(function (s) { new Image().src = base + 'brand/milestones/' + s + '.svg'; });
    };
    if (window.requestIdleCallback) requestIdleCallback(warm); else setTimeout(warm, 1500);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
}());
