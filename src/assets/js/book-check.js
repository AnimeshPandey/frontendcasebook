(function () {
  document.addEventListener('click', function (e) {
    var opt = e.target.closest('.book-q__opt');
    if (!opt) return;
    var q = opt.closest('.book-q');
    if (q.dataset.done) return;
    q.dataset.done = '1';
    var right = Number(q.dataset.answer);
    q.querySelectorAll('.book-q__opt').forEach(function (b, i) {
      b.setAttribute('aria-disabled', 'true');
      if (i === right) b.classList.add('is-right');
      else if (b === opt) b.classList.add('is-wrong');
    });
    var why = q.querySelector('.book-q__why');
    why.textContent = (Number(opt.dataset.i) === right ? 'Right. ' : 'Not quite. ') + why.textContent;
    why.hidden = false;
    why.setAttribute('role', 'status');
  });
})();
(function () {
  if (!window.IntersectionObserver) return;
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { e.target.removeAttribute('data-grow'); io.unobserve(e.target); } });
  }, { threshold: 0.35 });
  document.querySelectorAll('.book-chart').forEach(function (c) {
    if (c.getBoundingClientRect().top > innerHeight) { c.setAttribute('data-grow', ''); io.observe(c); }
  });
})();
