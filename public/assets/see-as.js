(function () {
  'use strict';
  var KINDS = { protanopia: 'protanopia (red-blind)', deuteranopia: 'deuteranopia (green-blind)', tritanopia: 'tritanopia (blue-blind)', achromatopsia: 'achromatopsia (no colour)' };
  var root = document.documentElement;

  function sync() {
    var v = KINDS[root.dataset.see] ? root.dataset.see : '';
    document.querySelectorAll('[data-see-select]').forEach(function (s) { s.value = v; });
    var n = document.getElementById('see-notice');
    if (!n) return;
    n.hidden = !v;
    n.querySelector('[data-see-name]').textContent = KINDS[v] || '';
  }

  function apply(v) {
    if (!KINDS[v]) v = '';
    try { if (v) sessionStorage.setItem('see', v); else sessionStorage.removeItem('see'); } catch (e) {}
    if (v) root.dataset.see = v; else delete root.dataset.see;
    sync();
  }

  document.addEventListener('change', function (e) {
    if (e.target.matches('[data-see-select]')) apply(e.target.value);
  });
  document.addEventListener('click', function (e) {
    if (!e.target.closest('[data-see-reset]')) return;
    apply('');
    var main = document.getElementById('main');
    if (main) main.focus({ preventScroll: true });
  });
  window.applySee = apply;
  sync();
})();
