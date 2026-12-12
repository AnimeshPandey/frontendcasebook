(function () {
  'use strict';
  var checks = document.querySelectorAll('.case-check');
  if (!checks.length) return;
  var slug = null;
  try { slug = JSON.parse(document.getElementById('casey-data').textContent).slug; } catch (e) { /* not a case page */ }

  checks.forEach(function (box, n) {
    var q = box.querySelector('.case-check__q'), opts = box.querySelectorAll('.case-check__opt');
    var hint = box.querySelector('.case-check__hint'), why = box.querySelector('.case-check__why');
    var group = box.querySelector('.case-check__options');
    if (!q || !opts.length || !group) return;
    q.id = q.id || 'case-check-' + n;
    group.setAttribute('role', 'group');
    group.setAttribute('aria-labelledby', q.id);
    if (hint) hint.hidden = true;
    if (why) why.hidden = true;
    var result = document.createElement('p');
    result.className = 'case-check__result';
    result.setAttribute('role', 'status');
    (why || group).before(result);
    var misses = 0;

    function finish(right, late) {
      box.dataset.answered = right ? 'right' : 'wrong';
      opts.forEach(function (o) {
        o.setAttribute('aria-disabled', 'true');
        if (o.hasAttribute('data-correct')) o.classList.add('is-right');
      });
      if (hint) hint.hidden = true;
      if (why) why.hidden = false;
      result.textContent = right ? 'Right.' : late ? 'Got it, on the second try.' : 'Not quite. The marked answer is the one that holds.';
      box.dispatchEvent(new CustomEvent('case-check-answered', { bubbles: true, detail: { right: right } }));
    }

    opts.forEach(function (o) {
      o.type = 'button';
      o.addEventListener('click', function () {
        if (box.dataset.answered) return;
        if (o.hasAttribute('data-correct')) return finish(misses === 0, misses > 0);
        o.classList.add('is-wrong');
        o.setAttribute('aria-disabled', 'true');
        misses++;
        if (box.dataset.check === 'spot' && misses === 1 && hint) {
          hint.hidden = false;
          result.textContent = 'Not that one. ' + hint.textContent;
          return;
        }
        finish(false);
      });
    });
  });

  var turn = document.querySelector('[data-chapter="your-turn"]');
  if (!turn) return;
  var mine = turn.querySelectorAll('.case-check');
  var score = document.createElement('p');
  score.className = 'case-check__score';
  score.setAttribute('role', 'status');
  mine[mine.length - 1].append(score);
  turn.addEventListener('case-check-answered', function () {
    var done = turn.querySelectorAll('.case-check[data-answered]').length;
    if (done < mine.length) return;
    var right = turn.querySelectorAll('.case-check[data-answered="right"]').length;
    score.textContent = right + ' of ' + mine.length + ' on the first try. This case joins your review deck in a week.';
    if (slug && window.CaseyCompanion && window.CaseyCompanion.recordEvent) window.CaseyCompanion.recordEvent('case-completed', { slug: slug });
  });
}());
