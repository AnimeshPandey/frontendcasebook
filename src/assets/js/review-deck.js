(function () {
  var root = document.getElementById('review-deck');
  var C = window.CaseyCompanion;
  var data = document.getElementById('interview-live-cases');
  if (!root || !C || !C.dueForReview || !data) return;
  var bySlug = {};
  JSON.parse(data.textContent).forEach(function (c) { bySlug[c.slug] = c; });
  var due = C.dueForReview(C.getState().caseProgress).filter(function (s) { return bySlug[s]; });
  if (!due.length) return;
  root.hidden = false;
  var stack = root.querySelector('[data-stack]');
  var actions = root.querySelector('[data-deck-actions]');
  var status = root.querySelector('[data-deck-status]');
  var results = [];
  var pre = document.documentElement.dataset.pathPrefix || '/';
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.classList.contains('casebook--reduce-motion');

  function esc(s) { var d = document.createElement('div'); d.textContent = s || ''; return d.innerHTML; }
  function label(track) { return String(track || '').split('-').map(function (w) { return w.charAt(0).toUpperCase() + w.slice(1); }).join(' '); }

  function render() {
    var rest = due.slice(results.length, results.length + 3);
    var hadFocus = root.contains(document.activeElement);
    if (!rest.length) return summary(hadFocus);
    stack.innerHTML = rest.map(function (s, i) {
      var c = bySlug[s];
      return '<article class="review-card" style="--i:' + i + '"' + (i ? ' aria-hidden="true"' : '') + '>' +
        '<p class="review-card__track">' + esc(label(c.track)) + '</p>' +
        '<h3 class="review-card__title">' + esc(c.title) + '</h3>' +
        '<p class="review-card__prompt">What broke, and what fixed it? Answer in your head before you look.</p>' +
        (i ? '' : '<a class="review-card__link" href="' + pre + s + '/">Re-read the case</a>') + '</article>';
    }).reverse().join('');
    status.textContent = 'Card ' + (results.length + 1) + ' of ' + due.length;
    swipe(stack.lastElementChild);
    if (hadFocus && !root.contains(document.activeElement)) stack.lastElementChild.querySelector('a').focus();
  }

  function grade(ok) {
    var top = stack.lastElementChild;
    if (!top || top.dataset.leaving) return;
    top.dataset.leaving = '1';
    results.push({ slug: due[results.length], ok: ok });
    if (ok && C.clearReview) C.clearReview(due[results.length - 1]);
    if (reduce || !top.animate) return render();
    top.animate([{ transform: top.style.transform || 'none', opacity: 1 },
      { transform: 'translateX(' + (ok ? 120 : -120) + '%) rotate(' + (ok ? 10 : -10) + 'deg)', opacity: 0 }],
      { duration: 220, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' }).onfinish = render;
  }

  function swipe(el) {
    var x0 = null, t0 = 0, dx = 0;
    el.addEventListener('pointerdown', function (e) {
      if (e.button || x0 !== null || e.target.closest('a')) return;
      x0 = e.clientX; t0 = e.timeStamp; dx = 0;
      el.setPointerCapture(e.pointerId);
      el.style.transition = 'none';
    });
    el.addEventListener('pointermove', function (e) {
      if (x0 === null) return;
      dx = e.clientX - x0;
      el.style.transform = 'translateX(' + dx + 'px) rotate(' + dx / 24 + 'deg)';
    });
    function end(e) {
      if (x0 === null) return;
      var v = Math.abs(dx) / Math.max(1, e.timeStamp - t0);
      x0 = null;
      if (Math.abs(dx) > 90 || (Math.abs(dx) > 20 && v > 0.11)) return grade(dx > 0);
      el.style.transition = 'transform .2s cubic-bezier(0.23, 1, 0.32, 1)';
      el.style.transform = '';
    }
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
  }

  function summary(hadFocus) {
    actions.hidden = true;
    var again = results.filter(function (r) { return !r.ok; });
    stack.innerHTML = '<div class="review-card review-card--done"><h3 class="review-card__title">' +
      (results.length - again.length) + ' of ' + results.length + ' remembered</h3>' +
      (again.length ? '<p>Worth a re-read:</p><ul>' + again.map(function (r) { return '<li><a href="' + pre + r.slug + '/">' + esc(bySlug[r.slug].title) + '</a></li>'; }).join('') + '</ul>'
        : '<p>Nothing to re-read. They come back for review after 30 and 90 days.</p>') + '</div>';
    status.textContent = 'Review done';
    var h = stack.querySelector('h3');
    h.tabIndex = -1;
    if (hadFocus) h.focus();
  }

  actions.addEventListener('click', function (e) {
    var b = e.target.closest('[data-grade]');
    if (b) grade(b.dataset.grade === '1');
  });
  root.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowRight') { e.preventDefault(); grade(true); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); grade(false); }
  });
  render();
})();
