import { cardsFrom, pick, schedule } from './schedule.mjs';

const KEY = 'casebook-questions-v1';
const ROLES = {
  backend: ['backend', 'system-design', 'coding', 'dsa'],
  ai: ['ai', 'system-design', 'coding'],
  fde: ['fde', 'ai', 'backend'],
  frontend: ['frontend', 'system-design', 'dsa'],
};

const root = document.querySelector('[data-iq]');
const $ = (name) => root.querySelector(`[data-iq-${name}]`);
const form = $('setup');
const run = $('run');
const results = $('results');
const pre = document.documentElement.dataset.pathPrefix || '/';
const link = (url) => pre + url.replace(/^\//, '');
const today = () => new Date().toLocaleDateString('en-CA');
const only = new URLSearchParams(location.search).get('guide');

// null when storage is blocked: the session then runs from memory.
const read = () => { try { return cardsFrom(localStorage.getItem(KEY)); } catch { return null; } };
let cards = read() ?? {};
const write = () => { try { localStorage.setItem(KEY, JSON.stringify({ cards })); } catch { /* storage blocked */ } };

const areas = new Map(); // area id to a promise of its questions
const load = (area) => {
  if (!areas.has(area)) {
    areas.set(area, fetch(`${pre}data/interview/${area}.json`)
      .then((res) => { if (!res.ok) throw new Error(res.status); return res.json(); })
      .then((guides) => guides.flatMap((g) => g.questions.map((q) => ({ ...q, id: `${g.id}#${q.anchor}`, guide: g.id, title: g.title, url: g.url }))))
      .catch((error) => { areas.delete(area); throw error; }));
  }
  return areas.get(area);
};

const values = () => new FormData(form);
function chosenAreas() {
  if (only) return [only.split('/')[0]];
  const role = values().get('role');
  return role === 'pick' ? values().getAll('area') : ROLES[role];
}

async function pool() {
  const wanted = chosenAreas().filter((a) => root.querySelector(`input[name="area"][value="${CSS.escape(a)}"]`));
  const level = values().get('level');
  const all = (await Promise.all(wanted.map(load))).flat();
  return all.filter((q) => (!only || q.guide === only) && (!level || q.level === level));
}

let asked = 0; // Only the newest count is written, whichever area arrives last.
async function count() {
  const mine = ++asked;
  cards = read() ?? cards;
  $('pool').textContent = 'Counting the questions.';
  $('start').disabled = true;
  try {
    const list = await pool();
    if (mine !== asked) return;
    const seen = list.filter((q) => cards[q.id]);
    const due = seen.filter((q) => cards[q.id].due <= today());
    $('pool').textContent = list.length
      ? `${list.length} questions match. You have rated ${seen.length}, and ${due.length} of those ${due.length === 1 ? 'is' : 'are'} due.`
      : 'No questions match. Pick an area or another level.';
    $('start').disabled = !list.length;
  } catch {
    if (mine === asked) $('pool').textContent = 'The questions could not be loaded. Check your connection, then change a choice to try again.';
  }
  $('forget').hidden = !Object.keys(cards).length;
}

// The second click of a double click would land on whatever the new view put under the pointer.
let swapped = -Infinity;
const swap = () => { swapped = performance.now(); };
document.addEventListener('click', (event) => {
  if (event.detail < 2 || performance.now() - swapped > 500) return;
  event.preventDefault();
  event.stopPropagation();
}, true);

// A guide opens beside the round, so reading it does not end the round.
const beside = (url, text) => Object.assign(document.createElement('a'), { href: link(url), textContent: text, target: '_blank', rel: 'noopener' });

const show = (section) => {
  swap();
  for (const s of [form, run, results]) s.hidden = s !== section;
  root.querySelector('.iq-all').hidden = section !== form;
};

let session;
function ask() {
  const q = session.list[session.i];
  swap();
  $('count').textContent = `Question ${session.i + 1} of ${session.list.length}`;
  $('meta').replaceChildren(`${q.level[0].toUpperCase()}${q.level.slice(1)}. From `, beside(q.url, q.title), ', which opens in a new tab.');
  $('question').innerHTML = q.question;
  $('own').value = '';
  $('answer').hidden = true;
  $('answer').innerHTML = q.answer;
  $('rate').hidden = true;
  $('show').hidden = false;
  $('question').focus();
}

function finish() {
  const by = (rating) => session.done.filter((d) => d.rating === rating);
  $('score').textContent = session.done.length
    ? `${by('solid').length} solid, ${by('partly').length} partly, ${by('missed').length} missed`
    : 'No question rated';
  const revisit = [...by('missed'), ...by('partly')];
  $('summary').textContent = revisit.length ? 'Read these again: each opens in a new tab. They will be asked again sooner.' : '';
  $('revisit').replaceChildren(...revisit.map(({ q }) => {
    const item = document.createElement('li');
    const a = beside(`${q.url}#${q.anchor}`, '');
    a.innerHTML = q.question;
    item.append(a);
    return item;
  }));
  show(results);
  $('score').focus();
}

const reflect = () => {
  $('areas').hidden = values().get('role') !== 'pick';
  count();
};
form.addEventListener('change', reflect);
// Coming back with the Back button, a browser restores the choices without saying they changed.
addEventListener('pageshow', reflect);

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const list = await pool().catch(() => []);
  if (!list.length) return count();
  // One guide is read through in its own order. Anything wider is picked by what is due.
  session = { list: only ? list : pick(list, cards, today(), Number(values().get('n'))), i: 0, done: [] };
  show(run);
  ask();
});

$('show').addEventListener('click', () => {
  swap();
  $('show').hidden = true;
  $('answer').hidden = false;
  $('rate').hidden = false;
  $('answer').focus();
});

$('rate').addEventListener('click', (event) => {
  const rating = event.target.closest('[data-rating]')?.dataset.rating;
  if (!rating) return;
  const q = session.list[session.i];
  // Read again first, so that a round in another tab keeps its ratings.
  cards = read() ?? cards;
  cards[q.id] = schedule(cards[q.id], rating, today());
  write();
  session.done.push({ q, rating });
  session.i += 1;
  if (session.i < session.list.length) ask();
  else finish();
});

$('end').addEventListener('click', finish);
// Start is disabled while counting, and a disabled button cannot take focus.
$('again').addEventListener('click', async () => { show(form); await count(); $('start').focus(); });

$('forget').addEventListener('click', (event) => {
  // A double click is one press, not the two it takes to forget.
  if (event.detail > 1) return;
  if (!$('forget').dataset.sure) {
    $('forget').dataset.sure = 'yes';
    $('forget').textContent = 'Press again to forget all ratings';
    return;
  }
  cards = {};
  write();
  delete $('forget').dataset.sure;
  $('forget').textContent = 'Forget my ratings';
  count();
});

const role = new URLSearchParams(location.search).get('role');
if (Object.hasOwn(ROLES, role ?? '')) form.querySelector(`input[name="role"][value="${role}"]`).checked = true;
if (only) {
  $('choose').hidden = true;
  $('length').hidden = true;
  $('only').hidden = false;
  $('only').textContent = 'The questions of one guide, in its own order.';
  const back = Object.assign(document.createElement('a'), { href: `${pre}interview/questions/`, textContent: ' Practise everything instead' });
  $('only').append(back);
}
show(form);
count();
