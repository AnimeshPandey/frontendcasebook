// Automated signals for the eight content checks (PLAN Part 3); the pass still reads every case in full.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), '../..');
const data = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, 'src/_data', f), 'utf8'));
const { chaptersForCase } = require(path.join(ROOT, 'lib/fdm-links.js'));
const manifest = data('manifest.json');
const symptoms = data('symptoms.json');
const refs = data('mvp-references.json');
const checked = new Map(data('checks.json').map((c) => [c.slug, c.date]));
const concepts = data('fdm/concepts.json');
const chapters = data('fdm/chapters.json');

const PRIMARY = /https:\/\/(developer\.mozilla\.org|graphql\.org|spec\.graphql\.org|relay\.dev|www\.apollographql\.com|react\.dev|[a-z.]*w3\.org|[a-z.]*whatwg\.org|tc39\.es|web\.dev|developer\.chrome\.com|www\.typescriptlang\.org|nodejs\.org|nextjs\.org|vuejs\.org|svelte\.dev|angular\.dev|webkit\.org|datatracker\.ietf\.org|www\.rfc-editor\.org|[a-z.]*owasp\.org|docs\.npmjs\.com|pnpm\.io|www\.cisa\.gov|martinfowler\.com|docs\.github\.com|stryker-mutator\.io|docs\.stripe\.com|docs\.sentry\.io|cheatsheetseries\.owasp\.org|modelcontextprotocol\.io|docs\.anthropic\.com|platform\.claude\.com|cursor\.com\/docs|www\.anthropic\.com\/(research|engineering)|arxiv\.org|www\.nngroup\.com|a2a-protocol\.org|eslint\.org|typescript-eslint\.io|openai\.github\.io|platform\.openai\.com|github\.com\/[\w-]+\/[\w-]+\/(blob|tree)|playwright\.dev|vitest\.dev|jestjs\.io|testing-library\.com|webpack\.js\.org|vite\.dev|tanstack\.com|redux\.js\.org|storybook\.js\.org|mswjs\.io|zod\.dev|docs\.pact\.io|turborepo\.dev)/;
const text = (html) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const words = (s) => new Set(s.toLowerCase().match(/[a-z]{4,}/g) || []);

function tones(src) {
  const out = { junior: '', mid: '', staff: '' };
  const parts = src.split(/(?=<div class="tone-(?:junior|mid|staff)")/);
  for (const p of parts) {
    const m = p.match(/^<div class="tone-(junior|mid|staff)"/);
    if (m) out[m[1]] += ' ' + text(p.split(/<\/section>/)[0]);
  }
  return out;
}

export function score(c) {
  const src = fs.readFileSync(path.join(ROOT, 'src/cases', c.slug, 'index.njk'), 'utf8');
  const t = tones(src);
  const body = text(src);
  const refHtml = Object.values(refs[c.slug] || {}).flat().join(' ');
  const j = words(t.junior), s = words(t.staff);
  const overlap = j.size ? [...j].filter((w) => s.has(w)).length / j.size : 1;
  const sym = symptoms[c.slug] || [];
  const checks = {
    symptom: sym.length > 0,
    demo: fs.existsSync(path.join(ROOT, 'src/assets/js/demos', `${c.slug}.js`))
      && (/\{%-?\s*demo\s/.test(src) || (/data-demo-state="broken"/.test(src) && /data-demo-state="fixed"/.test(src)) || /data-demo-type="code-only"/.test(src)),
    source: PRIMARY.test(src) || PRIMARY.test(refHtml),
    fixCode: (src.match(/<pre/g) || []).length > 0,
    howToCheck: /DevTools|Performance panel|Network panel|Elements panel|Lighthouse|\baxe\b|Playwright|Vitest|Jest|expect\(|\btest\(|assert|screen reader|VoiceOver|NVDA|\bTo check it,/i.test(body),
    whenNot: /when not|trade-?off|the cost|costs? (you|more|less)|overkill|not worth|downside|don't reach|skip it when|not every|is enough/i.test(t.mid + ' ' + t.staff),
    levelsDiffer: Boolean(t.mid && t.staff) && overlap < 0.7,
    waysOn: chaptersForCase(c, concepts, chapters).length > 0,
  };
  return {
    slug: c.slug,
    track: c.track,
    score: Object.values(checks).filter(Boolean).length,
    missing: Object.keys(checks).filter((k) => !checks[k]),
    words: body.split(' ').length,
    juniorStaffOverlap: Math.round(overlap * 100) / 100,
    factChecked: checked.get(c.slug) || null,
  };
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
  const rows = manifest.cases.filter((c) => c.status === (process.argv[2] || 'live')).map(score)
    .sort((a, b) => a.score - b.score || (a.factChecked ? 1 : 0) - (b.factChecked ? 1 : 0) || a.slug.localeCompare(b.slug));
  process.stdout.write(JSON.stringify(rows, null, 1) + '\n');
}
