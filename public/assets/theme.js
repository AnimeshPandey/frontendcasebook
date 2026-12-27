(function () {
  'use strict';

  var LABELS = { auto: 'Auto', light: 'Light', dark: 'Dark', pocket: 'Pocket', blueprint: 'Blueprint', thermal: 'Thermal', 'high-contrast': 'High contrast' };
  var DARK = { dark: 1, blueprint: 1, thermal: 1, 'high-contrast': 1 };
  var root = document.documentElement;
  var mqDark = matchMedia('(prefers-color-scheme: dark)');
  var mqMore = matchMedia('(prefers-contrast: more)');
  var mqCalm = matchMedia('(prefers-reduced-motion: reduce)');

  function stored() {
    try { var t = localStorage.getItem('theme'); return t !== 'auto' && LABELS[t] ? t : null; } catch (e) { return null; }
  }
  function system() { return mqMore.matches ? 'high-contrast' : mqDark.matches ? 'dark' : 'light'; }

  function paint(id) {
    root.dataset.theme = id;
    var choice = stored() || 'auto', name = LABELS[choice];
    document.querySelectorAll('.theme-menu-item[data-t]').forEach(function (el) {
      el.setAttribute('aria-selected', el.dataset.t === choice ? 'true' : 'false');
    });
    document.querySelectorAll('input[name="theme-choice"]').forEach(function (el) { el.checked = el.value === choice; });
    document.querySelectorAll('.theme-pick-btn:not(.lang-pick-btn)').forEach(function (b) { b.setAttribute('aria-label', 'Theme: ' + name + '. Change'); });
    document.querySelectorAll('[data-theme-name]').forEach(function (s) { s.textContent = name; });
    var cs = document.querySelector('meta[name="color-scheme"]');
    if (cs) cs.content = DARK[id] ? 'dark' : 'light';
    var meta = document.querySelector('meta[name="theme-color"]');
    var v = getComputedStyle(root).getPropertyValue('--theme-color-val').trim();
    if (meta && v) meta.content = v;
    document.dispatchEvent(new CustomEvent('themechange', { detail: { theme: id } }));
  }

  function applyTheme(choice, from) {
    if (!LABELS[choice]) choice = 'auto';
    try { choice === 'auto' ? localStorage.removeItem('theme') : localStorage.setItem('theme', choice); } catch (e) {}
    var go = function () { paint(choice === 'auto' ? system() : choice); };
    if (from && document.startViewTransition && !mqCalm.matches && !root.classList.contains('casebook--reduce-motion')) {
      var r = from.getBoundingClientRect();
      root.style.setProperty('--flood-l', r.left + 'px');
      root.style.setProperty('--flood-r', innerWidth - r.right + 'px');
      document.startViewTransition(go).ready.catch(function () {});
    } else go();
    var say = document.getElementById('shortcut-announce');
    if (say) say.textContent = 'Theme changed to ' + LABELS[choice];
  }

  function onSystem() { if (!stored()) paint(system()); }
  mqDark.addEventListener('change', onSystem);
  mqMore.addEventListener('change', onSystem);
  window.applyTheme = applyTheme;
  document.addEventListener('change', function (e) {
    if (e.target.name === 'theme-choice') applyTheme(e.target.value, e.target.closest('label'));
  });
  paint(stored() || system());
})();
