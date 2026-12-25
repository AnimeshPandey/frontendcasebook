(function () {
  'use strict';
  if (window.CasebookStory) return;

  var SKIP = { references: 1, next: 1, 'fix-it': 1 };
  var INTERACTIVE = 'a, button, input, select, textarea, label, summary, [tabindex], .case-demo';
  var dlg, bar, stage, head, status, count, casey, bubble, backBtn, nextBtn, opener;
  var beats = [], chapters = [], i = 0, moved = null, hints = [], tone = 'junior';
  var voiceBtn, audio, data = {}, lastCh = -1, voiceOn = false;
  try { voiceOn = localStorage.getItem('casebook-story-voice') === '1'; } catch (e) { /* private mode */ }

  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function shown(e) { return e.getClientRects().length > 0; }
  function caseTitle() { var h = document.querySelector('.case-cover__title'); return h ? h.textContent.trim() : document.title; }
  function pose(name) { return (document.documentElement.dataset.assetBase || '/assets/casey/') + tone + '/' + name + '.webp'; }

  var ASK = {
    predict: 'Guess first. Being wrong now makes the answer stick.',
    spot: "Find it. Miss once and I'll give you a hint.",
    recall: 'From memory this time, no scrolling back.',
  };

  function collect() {
    beats = []; chapters = [];
    document.querySelectorAll('section.case-chapter[data-chapter]').forEach(function (sec) {
      var id = sec.dataset.chapter;
      if (SKIP[id]) return;
      var h = sec.querySelector(':scope > h2'), nodes = [];
      Array.prototype.forEach.call(sec.children, function (c) {
        if (c === h || !shown(c)) return;
        if (/(^|\s)tone-(junior|mid|staff)(\s|$)/.test(c.className)) Array.prototype.forEach.call(c.children, function (n) { if (shown(n)) nodes.push(n); });
        else nodes.push(c);
      });
      if (!nodes.length) return;
      chapters.push({ id: id, title: h ? h.textContent.trim() : id, start: beats.length, n: nodes.length, sec: sec });
      nodes.forEach(function (n) { beats.push({ node: n, ch: chapters.length - 1 }); });
    });
  }

  function build() {
    dlg = el('dialog', 'story');
    dlg.setAttribute('aria-label', 'Story mode: ' + caseTitle());
    bar = el('div', 'story__bar');
    bar.setAttribute('role', 'group');
    bar.setAttribute('aria-label', 'Chapters');
    var exit = el('button', 'story__exit', '<span aria-hidden="true">&times;</span>');
    exit.type = 'button';
    exit.setAttribute('aria-label', 'Exit story mode');
    exit.addEventListener('click', function () { dlg.close(); });
    head = el('p', 'story__head');
    stage = el('div', 'story__stage');
    status = el('p', 'visually-hidden');
    status.setAttribute('aria-live', 'polite');
    var foot = el('div', 'story__foot');
    casey = el('img', 'story__casey');
    casey.alt = ''; casey.width = 64; casey.height = 64;
    bubble = el('p', 'story__bubble');
    count = el('p', 'story__count');
    backBtn = el('button', 'btn btn--ghost story__back', 'Back');
    nextBtn = el('button', 'btn btn--primary story__next', 'Next');
    voiceBtn = el('button', 'story__voice', '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor"/><path class="story__wave" d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>');
    voiceBtn.setAttribute('aria-label', "Casey's voice");
    voiceBtn.addEventListener('click', function () {
      voiceOn = !voiceOn;
      try { localStorage.setItem('casebook-story-voice', voiceOn ? '1' : '0'); } catch (e) { /* private mode */ }
      lastCh = -1;
      if (!voiceOn && audio) audio.pause();
      if (i < beats.length) say();
    });
    backBtn.type = nextBtn.type = voiceBtn.type = 'button';
    backBtn.addEventListener('click', function () { go(i - 1, -1); });
    nextBtn.addEventListener('click', function () { go(i + 1, 1); });
    foot.append(casey, bubble, count, voiceBtn, backBtn, nextBtn);
    var top = el('div', 'story__top');
    top.append(bar, exit);
    dlg.append(top, head, stage, status, foot);
    document.body.append(dlg);

    dlg.addEventListener('keydown', function (e) {
      var t = e.target, field = t.closest && t.closest('input, select, textarea, .case-demo');
      if (e.key === 'ArrowRight' || e.key === 'PageDown' || (e.key === ' ' && !t.closest(INTERACTIVE))) { if (field) return; e.preventDefault(); go(i + 1, 1); }
      else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { if (field) return; e.preventDefault(); go(i - 1, -1); }
      else if (/^[1-9]$/.test(e.key) && !field && chapters[e.key - 1]) go(chapters[e.key - 1].start, 1);
    });
    var x0 = null, y0 = 0, swiped = false;
    stage.addEventListener('pointerdown', function (e) { if (e.pointerType !== 'mouse') { x0 = e.clientX; y0 = e.clientY; } });
    stage.addEventListener('pointerup', function (e) {
      if (x0 === null) return;
      var dx = e.clientX - x0, dy = e.clientY - y0;
      x0 = null;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) && !e.target.closest('.case-demo')) { swiped = true; go(i + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1); }
    });
    stage.addEventListener('pointercancel', function () { x0 = null; });
    stage.addEventListener('click', function (e) {
      if (swiped) { swiped = false; return; }
      if (e.target.closest(INTERACTIVE)) return;
      var r = stage.getBoundingClientRect();
      if (e.clientX < r.left + r.width / 2) go(i - 1, -1); else go(i + 1, 1);
    });
    dlg.addEventListener('close', function () {
      var ch = chapters[(beats[i] || beats[beats.length - 1]).ch];
      putBack();
      if (audio) audio.pause();
      lastCh = -1;
      document.documentElement.style.overflow = '';
      var u = new URL(location.href); u.searchParams.delete('story'); history.replaceState(history.state, '', u);
      if (ch) ch.sec.scrollIntoView({ block: 'start', behavior: 'instant' });
      if (opener) opener.focus({ preventScroll: true });
    });
  }

  function putBack() { if (moved) { moved.ph.replaceWith(moved.node); moved = null; } }

  function paintBar() {
    bar.replaceChildren();
    chapters.forEach(function (c, k) {
      var b = el('button', 'story__seg', '<span></span>');
      b.type = 'button';
      b.setAttribute('aria-label', 'Chapter ' + (k + 1) + ' of ' + chapters.length + ': ' + c.title);
      b.addEventListener('click', function () { go(c.start, 1); });
      bar.append(b);
    });
  }

  function syncBar(ch) {
    Array.prototype.forEach.call(bar.children, function (b, k) {
      var c = chapters[k], p = i >= beats.length || k < ch ? 1 : k > ch ? 0 : (i - c.start + 1) / c.n;
      b.firstChild.style.setProperty('--p', p);
      if (k === ch) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
    });
  }

  function go(k, dir) {
    if (k < 0 || k > beats.length) return;
    var refocus = moved && moved.node.contains(document.activeElement);
    putBack();
    i = k;
    stage.replaceChildren();
    if (i === beats.length) { if (audio) audio.pause(); return done(); }
    nextBtn.disabled = false;
    var b = beats[i], c = chapters[b.ch], ph = document.createComment('story-beat');
    b.node.before(ph);
    moved = { node: b.node, ph: ph };
    var wrap = el('div', 'story__beat case-chapter is-visible');
    wrap.style.setProperty('--dir', dir || 1);
    wrap.append(b.node);
    stage.append(wrap);
    stage.scrollTop = 0;
    head.textContent = c.title;
    count.textContent = (i + 1) + ' / ' + beats.length;
    say();
    var demo = b.node.matches('.case-demo, [class*="case-demo"]') || !!b.node.querySelector('.case-demo');
    var ask = b.node.matches('.case-check') && b.node.querySelector('.case-check__q');
    if (ask) bubble.textContent = ASK[b.node.dataset.check] || ASK.recall;
    casey.src = pose(demo ? 'point' : ask ? 'think' : c.id === 'takeaway' ? 'proud' : 'talk');
    backBtn.disabled = i === 0;
    nextBtn.textContent = i === beats.length - 1 ? 'Finish' : 'Next';
    status.textContent = c.title + '. ' + (demo ? 'Interactive demo: press Tab to use it.' : ask ? ask.textContent.trim() + ' Press Tab to pick an answer.' : b.node.textContent.replace(/\s+/g, ' ').trim().slice(0, 600));
    syncBar(b.ch);
    if (refocus) (dir < 0 && !backBtn.disabled ? backBtn : nextBtn).focus();
  }

  function say() {
    var b = beats[i], c = chapters[b.ch];
    var hint = hints.filter(function (h) { return h.chapter === c.id; })[0];
    var line = voiceOn && ((data.voice && data.voice.sections) || []).filter(function (v) { return v.chapter === c.id; })[0];
    bubble.textContent = line ? (line[tone] || line.junior) : hint ? (hint[tone] || hint.junior) : '';
    voiceBtn.setAttribute('aria-pressed', voiceOn ? 'true' : 'false');
    if (voiceOn && line && b.ch !== lastCh) {
      audio = audio || new Audio();
      audio.src = (document.documentElement.dataset.pathPrefix || '/') + 'assets/casey/voice/' + data.slug + '/' + c.id + '-' + tone + '.mp3';
      audio.play().catch(function () { /* autoplay refused or clip missing: the caption still shows */ });
    }
    lastCh = b.ch;
  }

  function done() {
    var next = document.querySelector('[data-case-continue-next]');
    var box = el('div', 'story__done');
    box.innerHTML = '<h2>Case finished</h2><p></p>';
    box.querySelector('p').textContent = caseTitle();
    if (next) {
      var a = el('a', 'btn btn--primary');
      a.textContent = 'Next case: ' + next.querySelector('.case-continue__btn-title').textContent.trim();
      a.setAttribute('href', next.getAttribute('href'));
      box.append(a);
    }
    var back = el('button', 'btn btn--ghost', 'Back to the text');
    back.type = 'button';
    back.addEventListener('click', function () { dlg.close(); });
    box.append(back);
    stage.append(box);
    head.textContent = '';
    count.textContent = beats.length + ' / ' + beats.length;
    bubble.textContent = 'You made it to the end.';
    casey.src = pose('celebrate');
    backBtn.disabled = false;
    nextBtn.textContent = 'Next';
    nextBtn.disabled = true;
    status.textContent = 'Case finished.';
    syncBar(chapters.length - 1);
    (box.querySelector('a') || back).focus();
  }

  function open(btn) {
    opener = btn || null;
    try { tone = localStorage.getItem('casebook-tone') || 'junior'; } catch (e) { tone = 'junior'; }
    try { data = JSON.parse(document.getElementById('casey-data').textContent) || {}; } catch (e) { data = {}; }
    hints = data.hints || [];
    document.querySelectorAll('audio').forEach(function (a) { a.pause(); });
    collect();
    if (!beats.length) return;
    if (!dlg) build();
    paintBar();
    nextBtn.disabled = false;
    document.documentElement.style.overflow = 'hidden';
    dlg.showModal();
    var u = new URL(location.href); u.searchParams.set('story', '1'); history.replaceState(history.state, '', u);
    go(0, 1);
    nextBtn.focus();
  }

  window.CasebookStory = { open: open };
}());
