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
export const NAMES = {
  frontendcasebook: 'Casebook',
  'AnimeshPandey.github.io': 'Portfolio',
  'frontend-design-mastery': 'Book',
  scenes: 'Scenes',
  'casebook-extensions': 'Extensions',
  'casebook-plugins': 'Plugins',
  'casebook-explain-action': 'Explain action',
  'casebook-lint-action': 'Lint action',
};
export const KINDS = { new: 'New', fixed: 'Fixed', improved: 'Improved', behind: 'Behind the scenes' };
export const ON = ['new', 'fixed', 'improved'];

const PER_PAGE = 100;
const DAYS = 3;
const STEP = 4;
const RECENT = 7 * 864e5;
const MOST = 20;
const PAGES_SHOWN = 12;
const SEEN = 'casebook-releases-seen';

// Prefixes of work a visitor cannot see. "Build a ..." is a feature; "build: ..." is not.
const BEHIND = /^(ci|tests?|docs|chore|build|deps|refactor)(\([^)]*\))?!?:|^(release v?\d|merge )|^publish [a-z0-9]+(-[a-z0-9]+)+(,|$)/i;
const NEW = /^(add|new|publish|introduce|feat)\b|\bnew (cases?|guides?|lessons?|chapters?|stud(y|ies)|tools?)\b|\bis live\b|^chapter \d+:|^(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|\d+) ([\w-]+ ){0,3}?(cases|guides|lessons|chapters|studies|tools|drills|challenges)\b/i;
const FIXED = /^(fix|fixed|stop|keep|correct|repair|restore|prevent)\b/i;

export function kind(title, added = 0) {
  if (BEHIND.test(title)) return 'behind';
  if (added || NEW.test(title)) return 'new';
  const rest = title.replace(/^[^:]{2,24}:\s+/, ''); // "Studies: add ..." reads as "add ..."
  if (NEW.test(rest)) return 'new';
  return FIXED.test(title) || FIXED.test(rest) ? 'fixed' : 'improved';
}

// Signed out on purpose: GitHub can then only return public repositories.
export const searchUrl = (projects, page) => `https://api.github.com/search/issues?${new URLSearchParams({
  q: ['is:pr', 'is:merged', ...projects.map((p) => `repo:${p}`)].join(' '),
  sort: 'updated',
  order: 'desc',
  per_page: PER_PAGE,
  page,
})}`;

const newestFirst = (entries) => [...entries].sort((a, b) => b.at.localeCompare(a.at));
const nameOf = (item) => item.repository_url.split('/').pop();

export const fromSearch = (items) => items
  .filter((i) => i.pull_request?.merged_at)
  .map((i) => ({ at: i.pull_request.merged_at, project: nameOf(i), number: i.number, title: i.title, url: i.html_url, kind: kind(i.title), pages: [] }));

// The built log knows which pages a change added, so it wins over the same change from GitHub.
export const merge = (log, live) => newestFirst(new Map([...live, ...log].map((e) => [e.url, e])).values());

export function byDay(entries, dayOf = (iso) => new Date(iso).toLocaleDateString('en-CA')) {
  const days = new Map();
  for (const entry of newestFirst(entries)) {
    const day = dayOf(entry.at);
    if (!days.has(day)) days.set(day, []);
    days.get(day).push(entry);
  }
  return days;
}

export const latest = (items, most = MOST) => newestFirst(fromSearch(items))
  .filter((e) => e.kind !== 'behind')
  .slice(0, most)
  .map((e) => ({ title: e.title, at: e.at }));

// seen: null on a first visit, undefined when storage is blocked.
export function news(items, seen, now = Date.now()) {
  if (seen === undefined || !items?.length) return null;
  const [{ title, at }] = items;
  if (seen === null) return now - Date.parse(at) < RECENT ? { title, at, count: 0, say: true } : null;
  const count = items.filter((i) => i.at > seen).length;
  // The note speaks at most once a day; the dot shows any time.
  return count ? { title, at, count, more: count >= MOST, say: at.slice(0, 10) > seen.slice(0, 10) } : null;
}

/* ── One renderer, for the built page and the browser ── */

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const safe = (url) => esc(/^(https:\/\/|\/(?!\/))/.test(url) ? url : '#');
export const dayName = (day) => new Date(`${day}T00:00`).toLocaleDateString('en', { weekday: 'long', month: 'long', day: 'numeric' });

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

function what(entry) {
  const types = [...new Set(entry.pages.map((p) => p.type))];
  if (types.length !== 1) return NAMES[entry.project] ?? entry.project;
  if (entry.pages.length === 1) return types[0];
  return `${entry.pages.length} ${types[0] === 'Study' ? 'studies' : `${types[0].toLowerCase()}s`}`;
}

function row(entry, seen) {
  const where = NAMES[entry.project] ?? entry.project;
  const fresh = seen && entry.at > seen;
  const [first] = entry.pages;
  const one = entry.pages.length === 1;
  const title = one
    ? `<a class="rel-title" href="${safe(first.url)}">${esc(first.title)}</a><p class="rel-note">${esc(entry.title)}</p>`
    : `<a class="rel-title" href="${safe(entry.url)}">${esc(entry.title)}</a>`;
  const list = one || !first ? '' : `<ul class="rel-pages">${entry.pages.slice(0, PAGES_SHOWN).map((p) => `<li><a href="${safe(p.url)}">${esc(p.title)}</a></li>`).join('')}${entry.pages.length > PAGES_SHOWN ? `<li>and ${entry.pages.length - PAGES_SHOWN} more</li>` : ''}</ul>`;
  const ref = entry.number
    ? `<a class="rel-ref" href="${safe(entry.url)}">#${esc(entry.number)}<span class="visually-hidden"> on GitHub, ${esc(where)}</span></a>`
    : '';
  return `<li${fresh ? ' class="is-new"' : ''}><span class="rel-what">${esc(what(entry))}</span><div class="rel-body">${fresh ? '<span class="visually-hidden">New to you: </span>' : ''}${title}${list}</div>${ref}</li>`;
}

export function renderDays(days, { on = new Set(ON), seen } = {}) {
  return days.map(([day, entries]) => {
    const of = (k) => entries.filter((e) => e.kind === k);
    const parts = ON.filter((k) => on.has(k) && of(k).length)
      .map((k) => `<section class="rel-kind" data-kind="${k}"><h3>${KINDS[k]}</h3><ul>${of(k).map((e) => row(e, seen)).join('')}</ul></section>`);
    const behind = of('behind');
    if (behind.length) {
      parts.push(`<details class="rel-behind"${on.has('behind') ? ' open' : ''}><summary>${plural(behind.length, 'change')} behind the scenes</summary><ul>${behind.map((e) => row(e, seen)).join('')}</ul></details>`);
    }
    return parts.length ? `<section class="rel-day"><h2><time datetime="${esc(day)}">${esc(dayName(day))}</time></h2><div>${parts.join('')}</div></section>` : '';
  }).join('');
}

// The pages that opened each day, by type: a reader's index, with no notes about the work.
export function renderNew(days) {
  const listed = new Set();
  return days.map(([day, entries]) => {
    const types = new Map();
    for (const page of entries.flatMap((e) => e.pages)) {
      if (listed.has(page.url)) continue;
      listed.add(page.url);
      if (!types.has(page.type)) types.set(page.type, []);
      types.get(page.type).push(page);
    }
    if (!types.size) return '';
    const groups = [...types].map(([type, pages]) => `<h3>${type === 'Study' ? 'Studies' : `${esc(type)}s`}</h3><ul>${pages.map((p) => `<li><a href="${safe(p.url)}">${esc(p.title)}</a></li>`).join('')}</ul>`);
    return `<section class="new-day"><h2><time datetime="${esc(day)}">${esc(dayName(day))}</time></h2>${groups.join('')}</section>`;
  }).join('');
}

/* ── The browser ── */

const stored = (key) => {
  try { return localStorage.getItem(key); } catch { return undefined; }
};
const json = (key) => {
  try { return JSON.parse(stored(key)) ?? {}; } catch { return {}; }
};
const markSeen = (at) => {
  try { if (!(stored(SEEN) >= at)) localStorage.setItem(SEEN, at); } catch { /* storage blocked */ }
};

const hidden = (text) => Object.assign(document.createElement('span'), { className: 'visually-hidden', textContent: text });

function start(root) {
  const q = (name) => root.querySelector(`[data-${name}]`);
  const [tools, list, status, more, pick, find] = ['tools', 'list', 'status', 'more', 'project', 'find'].map(q);
  const buttons = [...root.querySelectorAll('[data-show]')];
  const before = stored(SEEN);
  const on = new Set(ON);
  const live = new Map();
  let log = [];
  let page = 0;
  let total = 0;
  let days = DAYS;
  let run = 0;
  let busy = false;
  let problem = '';

  for (const p of PROJECTS) pick.add(new Option(NAMES[p.split('/')[1]], p));

  const project = () => pick.value.split('/')[1];
  const has = (entry, text) => [entry.title, NAMES[entry.project], ...entry.pages.map((p) => p.title)].join(' ').toLowerCase().includes(text);

  function grouped() {
    const text = find.value.trim().toLowerCase();
    const mine = merge(log, [...live.values()]).filter((e) => (!project() || e.project === project()) && (!text || has(e, text)));
    return { text, all: [...byDay(mine)] };
  }

  function draw() {
    const { text, all } = grouped();
    const shown = text ? all : all.slice(0, days);
    const entries = shown.flatMap(([, rows]) => rows);
    list.innerHTML = renderDays(shown, { on, seen: before });
    for (const b of buttons) {
      b.setAttribute('aria-pressed', on.has(b.dataset.show));
      b.querySelector('b').textContent = entries.filter((e) => e.kind === b.dataset.show).length;
    }
    const fresh = before ? entries.filter((e) => e.at > before).length : 0;
    const since = shown.length ? dayName(shown.at(-1)[0]) : '';
    const count = !entries.length
      ? (text ? 'No change matches that.' : 'Nothing has been merged here yet.')
      : `${plural(entries.length, text ? 'match' : 'change').replace('matchs', 'matches')} since ${since}${fresh ? `, ${fresh} new since you last looked` : ''}`;
    status.textContent = problem ? `${problem} ${entries.length ? `Showing ${count}.` : ''}`.trim() : count;
    status.classList.toggle('has-new', fresh > 0);
    more.textContent = problem ? 'Try again' : 'Show older';
    more.hidden = !problem && !(all.length > shown.length || olderOnGitHub());
  }

  const olderOnGitHub = () => live.size < Math.min(total, 1000); // search stops at 1,000 results

  async function fetchLive() {
    const mine = run;
    let message = 'Could not reach GitHub, so changes since the last deploy may be missing.';
    try {
      const res = await fetch(searchUrl(pick.value ? [pick.value] : PROJECTS, page + 1));
      if (!res.ok) {
        message = res.status === 403 || res.status === 429
          ? 'GitHub is limiting requests from your network. Try again in a minute.'
          : `GitHub answered ${res.status}. Try again later.`;
        throw new Error(message);
      }
      const body = await res.json();
      if (mine !== run) return;
      page += 1;
      total = body.total_count;
      for (const entry of fromSearch(body.items)) live.set(entry.url, entry);
      problem = '';
    } catch {
      if (mine === run) problem = message;
    }
  }

  // Older days are complete only once GitHub's pages reach back that far.
  async function reach() {
    for (let tries = 0; tries < 3 && olderOnGitHub() && !problem; tries += 1) {
      const last = grouped().all.slice(0, days).at(-1)?.[0];
      const oldest = [...live.values()].map((e) => e.at).sort()[0];
      if (grouped().all.length >= days && oldest && new Date(oldest).toLocaleDateString('en-CA') < last) return;
      await fetchLive();
    }
  }

  async function load() {
    const mine = ++run;
    busy = true;
    status.textContent = 'Loading…';
    await fetchLive();
    if (mine !== run) return;
    draw();
    if (!pick.value && live.size) markSeen(merge(log, [...live.values()])[0].at);
    busy = false;
  }

  more.addEventListener('click', async () => {
    if (busy) return;
    busy = true;
    if (problem) {
      problem = '';
      await fetchLive();
    } else {
      days += STEP;
      await reach();
    }
    draw();
    busy = false;
  });
  pick.addEventListener('change', () => {
    live.clear();
    page = 0;
    total = 0;
    days = DAYS;
    problem = '';
    load();
  });
  find.addEventListener('input', draw);
  for (const b of buttons) {
    b.addEventListener('click', () => {
      if (!on.delete(b.dataset.show)) on.add(b.dataset.show);
      draw();
    });
  }

  tools.hidden = false;
  list.replaceChildren();
  status.textContent = 'Loading…';
  fetch(new URL('log.json', location.href))
    .then((res) => (res.ok ? res.json() : { items: [] }))
    .then(({ items }) => { log = items; })
    .catch(() => {})
    .then(load);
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
