export const KEY = 'casebook-book-v1';
export const STEPS = [0, 1, 3, 7, 21];
export const RATINGS = ['Missed it', 'Partly', 'Nailed it'];

// Same hash as book-cards.js, so the drill and the flashcards share one schedule.
export function cardId(q) { for (var h = 5381, i = 0; i < q.length; i++) h = ((h << 5) + h + q.charCodeAt(i)) | 0; return (h >>> 0).toString(36); }

export function rate(s, r, day) {
  const box = s ? s[0] : 0;
  if (r === 0) return [0, day];
  if (r === 1) return [box, day + 1];
  const up = Math.min(box + 1, STEPS.length - 1);
  return [up, day + STEPS[up]];
}

export function mmss(sec) { return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0'); }

export function queueFor(items, seen, day, part, chapters, fresh = 15) {
  const pool = items.filter((c) => !part || String((chapters[c.chapter] || [])[2]) === part);
  return pool.filter((c) => { const s = seen[cardId(c.q)]; return s && s[1] <= day; })
    .concat(pool.filter((c) => !seen[cardId(c.q)]).slice(0, fresh));
}

function start() {
  const root = document.querySelector('[data-drill]');
  if (!root) return;
  const $ = (s) => document.querySelector(s);
  const status = $('[data-drill-status]'), partSel = $('[data-drill-part]'), timeSel = $('[data-drill-time]');
  const canRecord = !!(window.MediaRecorder && navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
  let data, queue = [], card, timer, left, rec, chunks, audioUrl, tally = [0, 0, 0];
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } };
  const save = (st) => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  const today = () => { const d = new Date(); return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5); };
  const say = (t) => { status.textContent = t; };
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const btn = (text, cls, fn) => { const b = el('button', 'btn ' + cls, text); b.type = 'button'; b.addEventListener('click', fn); return b; };

  function stopAll() {
    clearInterval(timer);
    if (rec && rec.state === 'recording') rec.stop();
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    audioUrl = null;
  }

  function build() {
    stopAll();
    queue = queueFor(data.items, load().cards || {}, today(), partSel.value, data.chapters);
    tally = [0, 0, 0];
    $('[data-drill-count]').textContent = queue.length + ' questions today';
    next();
  }

  function next(moveFocus) {
    stopAll();
    card = queue.shift();
    root.replaceChildren();
    if (!card) {
      const done = el('div', 'book-card book-card--done');
      done.append(el('p', null, tally.some(Boolean)
        ? `Done for today. You rated ${tally[2]} answers nailed, ${tally[1]} partly and ${tally[0]} missed.`
        : 'Nothing left for today in this part. Come back tomorrow, or pick another part.'));
      root.append(done);
      say(done.textContent);
      return;
    }
    const ch = data.chapters[card.chapter] || [];
    const box = el('div', 'book-card book-drill');
    const q = el('p', 'book-card__q', card.q);
    q.id = 'drill-q';
    const clock = el('p', 'book-drill__clock');
    clock.setAttribute('role', 'timer');
    const hint = el('p', 'book-drill__hint');
    hint.hidden = true;
    hint.append(el('strong', null, `Chapter ${card.chapter}, ${ch[1] || ''}. `), ch[3] || '');
    const tools = el('div', 'book-drill__tools');
    const hintBtn = btn('Hint', 'btn--ghost', () => { hint.hidden = false; const n = hintBtn.nextElementSibling; hintBtn.remove(); n.focus(); say('Hint: ' + hint.textContent); });
    tools.append(hintBtn);
    const take = el('div', 'book-drill__take');
    if (canRecord) tools.append(btn('Record my answer', 'btn--ghost', (e) => record(e.currentTarget, take)));
    const showBtn = btn("Show the book's answer", 'btn--primary', () => reveal(box, tools));
    tools.append(showBtn);
    box.append(q, clock, hint, tools, take);
    root.append(box);
    countdown(clock);
    q.tabIndex = -1;
    if (moveFocus) q.focus({ preventScroll: true });
  }

  function countdown(clock) {
    left = Number(timeSel.value);
    if (!left) { clock.textContent = 'No timer. Take as long as you need.'; return; }
    clock.textContent = 'Think time left: ' + mmss(left);
    timer = setInterval(() => {
      left -= 1;
      clock.textContent = left > 0 ? 'Think time left: ' + mmss(left) : "Time's up. Answer out loud, then show the book's answer.";
      if (left <= 0) { clearInterval(timer); say(clock.textContent); }
    }, 1000);
  }

  async function record(b, take) {
    if (rec && rec.state === 'recording') { rec.stop(); return; }
    let stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); }
    catch (e) { say("The microphone wasn't allowed, so nothing was recorded."); return; }
    chunks = [];
    rec = new MediaRecorder(stream);
    rec.ondataavailable = (e) => chunks.push(e.data);
    rec.onstop = () => {
      stream.getTracks().forEach((t) => t.stop());
      if (audioUrl) URL.revokeObjectURL(audioUrl);
      audioUrl = URL.createObjectURL(new Blob(chunks, { type: rec.mimeType }));
      const a = el('audio');
      a.controls = true;
      a.src = audioUrl;
      a.setAttribute('aria-label', 'Your recorded answer');
      take.replaceChildren(a, el('p', 'book-drill__note', 'Your recording stays in this tab and is deleted when you move on.'));
      b.textContent = 'Record again';
      say('Recording stopped. Play it back below.');
    };
    rec.start();
    b.textContent = 'Stop recording';
    say('Recording. Press Stop recording when you have finished.');
  }

  function reveal(box, tools) {
    clearInterval(timer);
    const a = el('div', 'book-card__a');
    a.append(el('p', null, card.a));
    if (card.follow) a.append(el('p', 'book-card__follow', 'The interviewer follows up: ' + card.follow));
    const ch = data.chapters[card.chapter] || [];
    if (ch[0]) { const p = el('p'); const l = el('a', null, 'Read the chapter'); l.href = '/book/' + ch[0] + '/'; p.append(l); a.append(p); }
    const rateRow = el('div', 'book-drill__rate');
    rateRow.setAttribute('role', 'group');
    rateRow.setAttribute('aria-label', 'How did you do?');
    RATINGS.forEach((label, r) => rateRow.append(btn(label, r === 2 ? 'btn--primary' : 'btn--ghost', () => grade(r))));
    tools.querySelectorAll('.btn--primary').forEach((b) => b.remove());
    box.append(a, el('p', 'book-drill__ask', 'How did you do?'), rateRow);
    rateRow.lastChild.focus();
    say("The book's answer is shown. Rate yourself.");
  }

  function grade(r) {
    const st = load(), k = cardId(card.q);
    st.cards = st.cards || {};
    st.cards[k] = rate(st.cards[k], r, today());
    save(st);
    tally[r] += 1;
    if (r === 0) queue.splice(Math.min(3, queue.length), 0, card);
    next(true);
  }

  fetch('/fdm/cards.json').then((r) => r.json()).then((d) => {
    data = d;
    partSel.addEventListener('change', build);
    timeSel.addEventListener('change', () => { if (card) { clearInterval(timer); countdown(root.querySelector('.book-drill__clock')); } });
    build();
  }).catch(() => { root.textContent = 'The questions did not load.'; });
  addEventListener('pagehide', stopAll);
}

if (typeof document === 'object') start();
