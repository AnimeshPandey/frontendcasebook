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

// Signed out on purpose: GitHub can then only return public repositories.
export const searchUrl = (projects, page) => `https://api.github.com/search/issues?${new URLSearchParams({
  q: ['is:pr', 'is:merged', ...projects.map((p) => `repo:${p}`)].join(' '),
  sort: 'updated',
  order: 'desc',
  per_page: PER_PAGE,
  page,
})}`;

export function byDay(items, dayOf = (iso) => new Date(iso).toLocaleDateString('en-CA')) {
  const days = new Map();
  const merged = items
    .filter((i) => i.pull_request?.merged_at)
    .sort((a, b) => b.pull_request.merged_at.localeCompare(a.pull_request.merged_at));
  for (const item of merged) {
    const day = dayOf(item.pull_request.merged_at);
    const project = item.repository_url.split('/').pop();
    if (!days.has(day)) days.set(day, new Map());
    if (!days.get(day).has(project)) days.get(day).set(project, []);
    days.get(day).get(project).push({ title: item.title, url: item.html_url, number: item.number });
  }
  return days;
}

const el = (tag, ...children) => {
  const node = document.createElement(tag);
  node.append(...children);
  return node;
};

function draw(list, days) {
  list.replaceChildren(...[...days].flatMap(([day, projects]) => [
    el('h2', new Date(`${day}T00:00`).toLocaleDateString('en', { dateStyle: 'long' })),
    ...[...projects].flatMap(([project, rows]) => [
      el('h3', project),
      el('ul', ...rows.map((r) => {
        const link = el('a', r.title);
        link.href = r.url;
        return el('li', link, ` #${r.number}`);
      })),
    ]),
  ]));
}

function start(root) {
  const [list, status, more, pick] = ['list', 'status', 'more', 'project'].map((n) => root.querySelector(`[data-${n}]`));
  for (const p of PROJECTS) pick.add(new Option(p.split('/')[1], p));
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
      draw(list, byDay([...seen.values()]));
      status.textContent = seen.size ? `${seen.size} of ${total} merged changes` : 'Nothing has been merged here yet.';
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

if (typeof document !== 'undefined') {
  const root = document.querySelector('[data-releases]');
  if (root) start(root);
}
