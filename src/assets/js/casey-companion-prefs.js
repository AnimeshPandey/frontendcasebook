/**
 * casey-companion-prefs.js — Casey settings panel: tier, intensity, progress, voice, motion, file export.
 */
(function initCaseyCompanionPrefs() {
  'use strict';

  var STORAGE_KEY = 'casebook-companion-v1';
  var TIER_LABELS = {
    junior: 'Casey · Junior dev',
    mid: 'Casey · Mid-level dev',
    staff: 'Casey · Staff engineer',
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

  function liveTotal() {
    var bar = document.querySelector('[data-casebook-progress-bar]');
    if (bar && bar.getAttribute('aria-valuemax')) {
      return parseInt(bar.getAttribute('aria-valuemax'), 10) || 31;
    }
    return 31;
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
      { id: 'first-case-completed', label: 'First case completed', stamp: 'first-case' },
      { id: 'five-cases', label: 'Five cases completed', stamp: 'five-cases' },
      { id: 'ten-cases', label: 'Ten cases completed', stamp: 'streak' },
      { id: 'twenty-cases', label: 'Twenty cases completed', stamp: 'streak' },
      { id: 'hub-visit', label: 'Visited the hub', stamp: 'interview' },
    ];
    var ms = state.milestones || [];
    var assetBase = (document.documentElement.dataset.assetBase || '/assets/casey/').replace(/\/?$/, '/');
    return rows
      .map(function (r) {
        var done = ms.indexOf(r.id) !== -1;
        var stamp = assetBase + 'brand/milestones/' + r.stamp + '.svg';
        return (
          '<li class="casey-prefs-milestone' +
          (done ? ' casey-prefs-milestone--done' : '') +
          '">' +
          '<img class="casey-prefs-milestone__stamp" src="' +
          stamp +
          '" width="28" height="28" alt="" />' +
          '<span>' +
          (done ? '✓ ' : '○ ') +
          r.label +
          '</span>' +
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
    window.CaseyCompanion.setImgPose(img, assetBase, 'png', tier, panelPose(intensity), {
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
  var EXPORT_KEYS = ['casebook-companion-v1', 'casebook-tone', 'casebook-prefs-v1', 'casebook-interview-v1', 'casebook-visited', 'hub-onboarding-tour', 'theme'];

  function updateMotionStatus(root) {
    var el = root.querySelector('[data-casey-panel-motion-status]');
    if (!el || !prefs) return;
    var system = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefs.get('motion') === 'reduce') el.textContent = 'Casey’s animations are toned down on this site, whatever your system says.';
    else el.textContent = system
      ? 'Your system asks for reduced motion, so Casey’s animations are toned down.'
      : 'Your system allows motion, so Casey’s animations play in full.';
  }

  function syncPrefControls(root) {
    if (!prefs) return;
    var p = prefs.all();
    root.querySelectorAll('[data-casebook-pref]').forEach(function (el) {
      var k = el.getAttribute('data-casebook-pref');
      var on = el.hasAttribute('data-value') ? String(p[k]) === el.getAttribute('data-value') : p[k] === true;
      el.setAttribute('aria-checked', on ? 'true' : 'false');
    });
    updateMotionStatus(root);
  }

  function bindPrefControls(root) {
    if (!prefs) return;
    root.querySelectorAll('[data-casebook-pref]').forEach(function (el) {
      el.addEventListener('click', function () {
        var k = el.getAttribute('data-casebook-pref');
        var v = el.getAttribute('data-value');
        if (v === null) prefs.set(k, !prefs.get(k));
        else prefs.set(k, k === 'speed' ? parseFloat(v) : v);
      });
    });
  }

  function fileStatus(root, text) {
    var el = root.querySelector('[data-casebook-file-status]');
    if (el) el.textContent = text;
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
    fileStatus(root, 'Saved. Load this file on your other device.');
  }

  function parseProgressFile(text) {
    var file = JSON.parse(text);
    if (!file || file.app !== 'frontendcasebook' || file.version !== 1 || typeof file.data !== 'object' || !file.data) {
      throw new Error('not a Casebook progress file');
    }
    var out = {};
    EXPORT_KEYS.forEach(function (k) {
      var v = file.data[k];
      if (typeof v !== 'string' || v.length > 100000) return;
      if (/-v1$/.test(k)) JSON.parse(v);
      out[k] = v;
    });
    if (!Object.keys(out).length) throw new Error('empty');
    return { data: out, savedAt: typeof file.savedAt === 'string' ? file.savedAt.slice(0, 10) : '' };
  }

  function importProgress(root, input) {
    var f = input.files && input.files[0];
    input.value = '';
    if (!f) return;
    if (f.size > 500000) { fileStatus(root, 'That file is too large to be a progress file.'); return; }
    f.text().then(function (text) {
      var parsed;
      try { parsed = parseProgressFile(text); } catch (e) {
        fileStatus(root, 'That isn’t a Casebook progress file.');
        return;
      }
      if (!window.confirm('Replace the progress on this device with the file' + (parsed.savedAt ? ' saved on ' + parsed.savedAt : '') + '?')) return;
      try {
        EXPORT_KEYS.forEach(function (k) { localStorage.removeItem(k); });
        Object.keys(parsed.data).forEach(function (k) { localStorage.setItem(k, parsed.data[k]); });
      } catch (e) {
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
        if (!window.confirm('Reset Casey memory and progress on this device?')) return;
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
    window.CaseyCompanion.setImgPose(img, assetBase, 'png', tier, pose, { alt: '' });
  }

  function refreshPanel(root) {
    var state = loadState();
    var tier = window.CasebookTone ? window.CasebookTone.getTone() : 'junior';
    var intensity = state.caseyIntensity || 'full';
    updatePanelLabels(root, tier);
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
    window.PrefsChrome.PopoverMenu(btn, menu, {
      onOpen: function () {
        // wirePanels()/bindPanel() only ever run their setup once per root
        // (caseyPanelBound guard) — the panel's already bound by boot() on
        // page load, so what "refresh on open" actually needs is refreshPanel
        // itself, which recomputes progress/milestones/motion status live.
        document.querySelectorAll('[data-casey-prefs-root]').forEach(refreshPanel);
      },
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
