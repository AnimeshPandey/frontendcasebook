export const PROJECTS = [
  'AnimeshPandey/frontendcasebook',
  'AnimeshPandey/AnimeshPandey.github.io',
  'AnimeshPandey/frontend-design-mastery',
  'AnimeshPandey/scenes',
  'frontendcasebook/casebook-extensions',
  'frontendcasebook/casebook-plugins',
  'frontendcasebook/casebook-explain-action',
  'frontendcasebook/casebook-lint-action',
];
const PER_PAGE = 100;
const PER_DAY = 8;
const RECENT = 7 * 864e5;
const MOST = 20;
const SEEN = 'casebook-releases-seen';
// Titles that change nothing a visitor can see.
const BEHIND = /^(ci|tests?|docs|chore|build|deps)\b/i;

// Signed out on purpose: GitHub can then only return public repositories.
export const searchUrl = (projects, page) => `https://api.github.com/search/issues?${new URLSearchParams({
  q: ['is:pr', 'is:merged', ...projects.map((p) => `repo:${p}`)].join(' '),
  sort: 'updated',
  order: 'desc',
  per_page: PER_PAGE,
  page,
})}`;

const newestFirst = (items) => items
  .filter((i) => i.pull_request?.merged_at)
  .sort((a, b) => b.pull_request.merged_at.localeCompare(a.pull_request.merged_at));

export function byDay(items, dayOf = (iso) => new Date(iso).toLocaleDateString('en-CA')) {
  const days = new Map();
  for (const item of newestFirst(items)) {
    const at = item.pull_request.merged_at;
    const day = dayOf(at);
    const project = item.repository_url.split('/').pop();
    if (!days.has(day)) days.set(day, new Map());
    if (!days.get(day).has(project)) days.get(day).set(project, []);
    days.get(day).get(project).push({ title: item.title, url: item.html_url, number: item.number, at });
  }
  return days;
}

export const latest = (items, most = MOST) => newestFirst(items)
  .filter((i) => !BEHIND.test(i.title))
  .slice(0, most)
  .map((i) => ({ title: i.title, at: i.pull_request.merged_at }));

// seen: null on a first visit, undefined when storage is blocked.
export function news(items, seen, now = Date.now()) {
  if (seen === undefined || !items?.length) return null;
  const [{ title, at }] = items;
  if (seen === null) return now - Date.parse(at) < RECENT ? { title, at, count: 0, say: true } : null;
  const count = items.filter((i) => i.at > seen).length;
  // The note speaks at most once a day; the dot shows any time.
  return count ? { title, at, count, more: count >= MOST, say: at.slice(0, 10) > seen.slice(0, 10) } : null;
}

const stored = (key) => {
  try { return localStorage.getItem(key); } catch { return undefined; }
};
const json = (key) => {
  try { return JSON.parse(stored(key)) ?? {}; } catch { return {}; }
};
const markSeen = (at) => {
  try { if (!(stored(SEEN) >= at)) localStorage.setItem(SEEN, at); } catch { /* storage blocked */ }
};

const el = (tag, ...children) => {
  const node = document.createElement(tag);
  node.append(...children);
  return node;
};
const hidden = (text) => Object.assign(el('span', text), { className: 'visually-hidden' });

function entry(row, seen) {
  const link = el('a', row.title);
  link.href = row.url;
  const li = el('li', link, ' ', Object.assign(el('span', `#${row.number}`), { className: 'releases__id' }));
  if (seen && row.at > seen) {
    li.className = 'is-new';
    li.prepend(hidden('New: '));
  }
  return li;
}

function draw(list, days, seen) {
  list.replaceChildren(...[...days].map(([day, projects]) => el('section',
    el('h2', new Date(`${day}T00:00`).toLocaleDateString('en', { dateStyle: 'medium' })),
    el('div', ...[...projects].flatMap(([project, rows]) => [
      el('h3', project),
      el('ul', ...rows.slice(0, PER_DAY).map((r) => entry(r, seen))),
      ...(rows.length > PER_DAY ? [el('details',
        el('summary', `${rows.length - PER_DAY} more from this day`),
        el('ul', ...rows.slice(PER_DAY).map((r) => entry(r, seen))))] : []),
    ])),
  )));
}

function start(root) {
  const [list, status, more, pick] = ['list', 'status', 'more', 'project'].map((n) => root.querySelector(`[data-${n}]`));
  for (const p of PROJECTS) pick.add(new Option(p.split('/')[1], p));
  const before = stored(SEEN);
  const seen = new Map();
  let page = 0;
  let run = 0;
  let busy = false;

  async function load() {
    const mine = ++run;
    busy = true;
    status.textContent = 'Loading…';
    let problem = 'Could not reach GitHub. Check your connection and try again.';
    try {
      const res = await fetch(searchUrl(pick.value ? [pick.value] : PROJECTS, page + 1));
      if (!res.ok) {
        problem = res.status === 403 || res.status === 429
          ? 'GitHub is limiting requests from your network. Try again in a minute.'
          : `GitHub answered ${res.status}. Try again later.`;
        throw new Error(problem);
      }
      const { items, total_count: total } = await res.json();
      if (mine !== run) return;
      page += 1;
      for (const item of items) seen.set(item.html_url, item);
      const all = [...seen.values()];
      draw(list, byDay(all), before);
      const fresh = before ? newestFirst(all).filter((i) => i.pull_request.merged_at > before).length : 0;
      status.textContent = seen.size
        ? `${seen.size} of ${total} merged changes${fresh ? `, ${fresh} new since you last looked` : ''}`
        : 'Nothing has been merged here yet.';
      status.classList.toggle('has-new', fresh > 0);
      if (!pick.value && all.length) markSeen(newestFirst(all)[0].pull_request.merged_at);
      more.textContent = 'Show older';
      more.hidden = page * PER_PAGE >= Math.min(total, 1000); // search stops at 1,000 results
    } catch {
      if (mine !== run) return;
      status.textContent = problem;
      more.textContent = 'Try again';
      more.hidden = false;
    }
    busy = false;
  }

  more.addEventListener('click', () => { if (!busy) load(); });
  pick.addEventListener('change', () => {
    seen.clear();
    page = 0;
    list.replaceChildren();
    more.hidden = true;
    load();
  });
  load();
}

async function announce(button) {
  let items;
  try {
    ({ items } = await (await fetch(new URL('latest.json', button.href))).json());
  } catch { return; }
  const found = news(items, stored(SEEN));
  if (!found) return;
  if (found.count) {
    button.classList.add('has-news');
    button.append(hidden(' (new)'));
  }
  const note = document.querySelector('[data-news]');
  if (!note || !found.say) return;
  const part = (n) => note.querySelector(`[data-news-${n}]`);
  part('title').textContent = found.title;
  if (found.count) part('count').textContent = `${found.count}${found.more ? '+' : ''}`;
  else {
    part('since').hidden = true;
    part('first').hidden = false;
  }
  const casey = part('casey');
  if (json('casebook-companion-v1').caseyIntensity === 'off') casey?.remove();
  else if (casey) {
    const tier = stored('casebook-tone');
    if (tier === 'mid' || tier === 'staff') casey.src = casey.src.replace(/\/junior\//, `/${tier}/`);
  }
  note.classList.toggle('news--still', json('casebook-prefs-v1').motion === 'reduce');
  const done = () => {
    markSeen(found.at);
    note.hidden = true;
    button.classList.remove('has-news');
  };
  part('close').addEventListener('click', done);
  note.addEventListener('keydown', (e) => { if (e.key === 'Escape') done(); });
  // Back from the notes, the browser may restore this page as it was.
  addEventListener('pageshow', () => {
    if (!(stored(SEEN) >= found.at)) return;
    note.hidden = true;
    button.classList.remove('has-news');
  });
  setTimeout(() => {
    note.hidden = stored(SEEN) >= found.at;
    // Big text or a short screen: the dot is enough.
    if (note.offsetHeight > (innerHeight - (document.querySelector('.dock')?.offsetHeight ?? 0)) / 2) note.hidden = true;
  }, 1200);
}

if (typeof document !== 'undefined') {
  const root = document.querySelector('[data-releases]');
  const button = document.querySelector('[data-ships]');
  if (root) start(root);
  else if (button) announce(button);
}
