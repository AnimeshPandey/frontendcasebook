(function () {
  var KEY = 'casebook-book-v1';
  var root = document.querySelector('[data-quiz-root]');
  if (!root) return;
  var data, state = load(), seq = 0;

  function load() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} }
  function ymd(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function esc(s) { var d = document.createElement('div'); d.textContent = s; return d.innerHTML; }

  function streak() {
    var days = state.days || {}, n = 0, d = new Date();
    if (!days[ymd(d)]) d.setDate(d.getDate() - 1);
    while (days[ymd(d)]) { n++; d.setDate(d.getDate() - 1); }
    return n;
  }

  function showStreak() {
    var el = document.querySelector('[data-streak]'), n = streak();
    el.hidden = !n;
    el.textContent = n === 1 ? '1-day streak' : n + '-day streak';
  }

  function quiet() {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return true;
    try { return (JSON.parse(localStorage.getItem('casebook-companion-v1')) || {}).caseyIntensity in { quiet: 1, off: 1 }; } catch (e) { return false; }
  }

  function confetti(at) {
    if (quiet()) return;
    var r = at.getBoundingClientRect(), burst = document.createElement('span');
    burst.className = 'casey-burst book-confetti';
    burst.setAttribute('aria-hidden', 'true');
    burst.style.left = r.left + r.width / 2 + 'px';
    burst.style.top = r.top + r.height / 2 + 'px';
    for (var i = 0; i < 18; i++) {
      var a = (i / 18) * Math.PI * 2, dot = document.createElement('i'), dist = 60 + (i % 3) * 22;
      dot.style.setProperty('--dx', Math.round(Math.cos(a) * dist) + 'px');
      dot.style.setProperty('--dy', Math.round(Math.sin(a) * dist) + 'px');
      dot.style.animationDelay = (i % 4) * 35 + 'ms';
      burst.appendChild(dot);
    }
    document.body.appendChild(burst);
    setTimeout(function () { burst.remove(); }, 1200);
  }

  function render(host, q, picked, onPick) {
    var ch = data.chapters[q.chapter] || [];
    var id = 'bq-' + (++seq);
    host.innerHTML = '<div class="book-q" role="group" aria-labelledby="' + id + '"><p class="book-q__prompt" id="' + id + '">' + esc(q.prompt) + '</p>' +
      q.options.map(function (o, i) { return '<button type="button" class="book-q__opt" data-i="' + i + '">' + esc(o) + '</button>'; }).join('') +
      '<p class="book-q__why" role="status"></p></div>';
    var fs = host.firstChild;
    function mark(i) {
      fs.querySelectorAll('.book-q__opt').forEach(function (b, k) {
        b.setAttribute('aria-disabled', 'true');
        if (k === q.answer) b.classList.add('is-right');
        else if (k === i) b.classList.add('is-wrong');
      });
      var why = fs.querySelector('.book-q__why');
      why.innerHTML = (i === q.answer ? 'Right. ' : 'Not quite. ') + esc(q.why) +
        (ch[0] ? ' <a href="/book/' + ch[0] + '/">Chapter ' + q.chapter + ': ' + esc(ch[1]) + '</a>' : '');
    }
    if (picked != null) return mark(picked);
    fs.addEventListener('click', function (e) {
      var b = e.target.closest('.book-q__opt');
      if (!b || fs.dataset.done) return;
      fs.dataset.done = '1';
      mark(Number(b.dataset.i));
      onPick(Number(b.dataset.i));
    });
  }

  function daily() {
    var today = new Date(), key = ymd(today);
    var day = Math.floor(Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()) / 864e5);
    // Prime stride: every question shows once before any repeats.
    var idx = (day * 7919) % data.items.length, q = data.items[idx];
    var done = (state.days || {})[key];
    root.innerHTML = '<p class="book-quiz__date">' + today.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' }) + '</p><div></div>';
    render(root.lastChild, q, done ? done.c : null, function (i) {
      (state.days = state.days || {})[key] = { c: i, ok: i === q.answer ? 1 : 0 };
      save();
      showStreak();
      var n = streak();
      if (n && n % 7 === 0) confetti(document.querySelector('[data-streak]'));
    });
    showStreak();
  }

  function practice() {
    var part = document.querySelector('[data-practice-part]').value;
    var pool = data.items.filter(function (q) { return !part || String((data.chapters[q.chapter] || [])[2]) === part; });
    var score = document.querySelector('[data-practice-score]'), right = 0, seen = 0;
    var host = document.querySelector('[data-practice-host]') || document.createElement('div');
    host.setAttribute('data-practice-host', '');
    score.before(host);
    function next() {
      var q = pool[Math.floor(Math.random() * pool.length)];
      render(host, q, null, function (i) {
        seen++; if (i === q.answer) right++;
        score.hidden = false;
        score.innerHTML = right + ' of ' + seen + ' right this session. <button type="button" class="btn btn--ghost btn--sm" data-practice-next>Next question</button>';
        score.querySelector('[data-practice-next]').addEventListener('click', function () { next(); host.querySelector('.book-q__opt').focus(); });
      });
    }
    next();
  }

  fetch('/fdm/quiz.json').then(function (r) { return r.json(); }).then(function (d) {
    data = d;
    daily();
    document.querySelector('[data-practice-start]').addEventListener('click', practice);
  }).catch(function () { root.textContent = 'The questions did not load. Every question also sits at the end of its chapter.'; });
})();
