(function () {
  var KEY = 'casebook-book-v1', STEPS = [0, 1, 3, 7, 21], NEW_PER_SESSION = 15;
  var deck = document.querySelector('[data-deck]'), actions = document.querySelector('[data-deck-actions]');
  if (!deck) return;
  var data, queue = [], card, flipped = false, state = load();
  function reduce() { return window.CasebookPrefs ? CasebookPrefs.reducedMotion() : matchMedia('(prefers-reduced-motion: reduce)').matches; }

  function load() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} }
  function today() { var d = new Date(); return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5); }
  function id(q) { for (var h = 5381, i = 0; i < q.length; i++) h = ((h << 5) + h + q.charCodeAt(i)) | 0; return (h >>> 0).toString(36); }
  function esc(s) { var d = document.createElement('div'); d.textContent = s || ''; return d.innerHTML; }

  function build() {
    var part = document.querySelector('[data-cards-part]').value, t = today(), seen = state.cards || {};
    var pool = data.items.filter(function (c) { return !part || String((data.chapters[c.chapter] || [])[2]) === part; });
    var due = pool.filter(function (c) { var s = seen[id(c.q)]; return s && s[1] <= t; });
    var fresh = pool.filter(function (c) { return !seen[id(c.q)]; }).slice(0, NEW_PER_SESSION);
    queue = due.concat(fresh);
    document.querySelector('[data-cards-count]').textContent = due.length + ' due, ' + fresh.length + ' new';
    next();
  }

  function next() {
    card = queue.shift();
    flipped = false;
    if (!card) {
      deck.innerHTML = '<div class="book-card book-card--done"><p>Nothing left for today in this deck. Come back tomorrow, or pick another part.</p></div>';
      actions.hidden = true;
      return;
    }
    var ch = data.chapters[card.chapter] || [];
    deck.innerHTML = '<div class="book-card">' +
      '<p class="book-card__kicker">' + (ch[0] ? 'Chapter ' + card.chapter + ': ' + esc(ch[1]) : '') + '</p>' +
      '<p class="book-card__q">' + esc(card.q) + '</p>' +
      '<div class="book-card__a" hidden><p>' + esc(card.a) + '</p>' + (card.follow ? '<p class="book-card__follow">Follow-up: ' + esc(card.follow) + '</p>' : '') +
      (ch[0] ? '<p><a href="/book/' + ch[0] + '/">Read the chapter</a></p>' : '') + '</div></div>';
    actions.hidden = false;
    actions.querySelector('[data-flip]').hidden = false;
    swipe(deck.firstChild);
  }

  function flip() {
    if (!card || flipped) return;
    flipped = true;
    deck.querySelector('.book-card__a').hidden = false;
    var flipBtn = actions.querySelector('[data-flip]');
    if (document.activeElement === flipBtn) actions.querySelector('[data-grade="1"]').focus();
    flipBtn.hidden = true;
  }

  function grade(ok) {
    if (!card) return;
    var k = id(card.q), s = (state.cards = state.cards || {})[k] || [0, 0];
    var box = ok ? Math.min(s[0] + 1, STEPS.length - 1) : 0;
    state.cards[k] = [box, today() + STEPS[box]];
    save();
    if (!ok) queue.splice(Math.min(3, queue.length), 0, card);
    var el = deck.firstChild;
    if (reduce() || !el.animate) return next();
    el.animate([{ transform: el.style.transform || 'none', opacity: 1 }, { transform: 'translateX(' + (ok ? 120 : -120) + '%) rotate(' + (ok ? 12 : -12) + 'deg)', opacity: 0 }],
      { duration: 220, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' }).onfinish = next;
  }

  function swipe(el) {
    var x0 = null, t0 = 0, dx = 0;
    el.addEventListener('pointerdown', function (e) { if (e.button || e.target.closest('a')) return; x0 = e.clientX; t0 = e.timeStamp; dx = 0; el.setPointerCapture(e.pointerId); });
    el.addEventListener('pointermove', function (e) {
      if (x0 === null || !flipped) return;
      dx = e.clientX - x0;
      el.style.transform = 'translateX(' + dx + 'px) rotate(' + dx / 20 + 'deg)';
    });
    el.addEventListener('pointerup', function (e) {
      if (x0 === null) return;
      var v = Math.abs(dx) / Math.max(1, e.timeStamp - t0);
      x0 = null;
      if (!flipped) return flip();
      if (Math.abs(dx) > 90 || (Math.abs(dx) > 20 && v > 0.11)) return grade(dx > 0);
      el.style.transition = 'transform .2s cubic-bezier(0.23, 1, 0.32, 1)';
      el.style.transform = '';
      setTimeout(function () { el.style.transition = ''; }, 220);
    });
  }

  actions.addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (!b) return;
    if (b.hasAttribute('data-flip')) flip(); else if (flipped) grade(b.dataset.grade === '1'); else flip();
  });
  document.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.target.closest('input, select, textarea') || e.metaKey || e.ctrlKey) return;
    if (e.key === ' ') { if (e.target.closest('button, a, summary')) return; e.preventDefault(); flip(); }
    else if (flipped && e.key === 'ArrowRight') grade(true);
    else if (flipped && e.key === 'ArrowLeft') grade(false);
  });

  fetch('/fdm/cards.json').then(function (r) { return r.json(); }).then(function (d) {
    data = d;
    document.querySelector('[data-cards-part]').addEventListener('change', build);
    build();
  }).catch(function () { deck.textContent = 'The cards did not load.'; });
})();
