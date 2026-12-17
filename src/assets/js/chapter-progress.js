/* chapter-progress.js: marks the chapter being read, in the panel and the dock. */
(function () {
  'use strict';
  var heads = Array.prototype.slice.call(document.querySelectorAll('.case-scroll .case-chapter h2[id]'));
  var lists = document.querySelectorAll('.case-chapters ol');
  if (!heads.length || !lists.length || !('IntersectionObserver' in window)) return;

  function mark(i) {
    if (i < 0) return;
    lists.forEach(function (ol) {
      ol.querySelectorAll('a').forEach(function (a, n) {
        if (n !== i) { a.removeAttribute('aria-current'); return; }
        a.setAttribute('aria-current', 'location');
        var box = a.closest('.casey-coach');
        if (box.scrollHeight <= box.clientHeight) return;
        var gap = a.getBoundingClientRect().bottom - box.getBoundingClientRect().bottom;
        if (gap > 0) box.scrollTop += gap + 8;
      });
    });
    document.querySelectorAll('.casey-coach__pos').forEach(function (el) {
      el.textContent = 'Chapter ' + (i + 1) + ' of ' + heads.length;
    });
  }

  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (!e.isIntersecting) return;
      mark(heads.findIndex(function (h) { return e.target.contains(h); }));
    });
  }, { rootMargin: '-20% 0px -80% 0px' });
  heads.forEach(function (h) { io.observe(h.closest('.case-chapter')); });
  mark(0);
}());
