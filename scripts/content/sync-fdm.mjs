#!/usr/bin/env node
// Usage: FDM_DIR=<checkout> node scripts/content/sync-fdm.mjs  (or no FDM_DIR to clone the pinned tag)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const FDM_TAG = 'v3.26.1';
export const FDM_SOLUTIONS = 'd28ecf46ac581dc55a53ea1d88ac1416ff272a41';
const REPO = 'AnimeshPandey/frontend-design-mastery';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = path.join(ROOT, 'src/_data/fdm');
const DIAGRAMS = path.join(ROOT, 'public/fdm/diagrams');
const BLOB = `https://github.com/${REPO}/blob/${FDM_TAG}`;
const TREE = `https://github.com/${REPO}/tree/${FDM_TAG}`;

function source() {
  if (process.env.FDM_DIR) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fdm-'));
    execFileSync('sh', ['-c', `git -C "$1" archive "$2" | tar -x -C "$3"`, 'sh', process.env.FDM_DIR, FDM_TAG, dir]);
    return dir;
  }
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fdm-'));
  execFileSync('git', ['clone', '-q', '--depth', '1', '--branch', FDM_TAG, `https://github.com/${REPO}.git`, dir]);
  return dir;
}

const read = (dir, p) => fs.readFileSync(path.join(dir, p), 'utf8');

// The day a chapter's text last changed, for the sitemap. It needs git history, so a run without
// FDM_DIR (a shallow clone) keeps the dates already recorded.
function updatedDays() {
  const recorded = path.join(OUT, 'chapters.json');
  const before = new Map(fs.existsSync(recorded) ? JSON.parse(fs.readFileSync(recorded, 'utf8')).map((c) => [c.slug, c.updated]) : []);
  return (chapter) => (process.env.FDM_DIR
    ? execFileSync('git', ['-C', process.env.FDM_DIR, 'log', '-1', '--format=%cs', FDM_TAG, '--', `${chapter.dir}/README.md`], { encoding: 'utf8' }).trim()
    : before.get(chapter.slug));
}

export function parseDemoTables(text) {
  const lines = text.split('\n');
  const tables = [];
  for (let i = 1; i < lines.length; i++) {
    if (!/^-+(\s{2,}-+)*\s*$/.test(lines[i]) || !lines[i - 1].trim()) continue;
    const spans = [...lines[i].matchAll(/-+/g)].map((m) => [m.index, m.index + m[0].length]);
    const cut = (l) => spans.map(([a], k) => l.slice(a, k + 1 < spans.length ? spans[k + 1][0] : undefined).trim());
    const rows = [];
    for (let j = i + 1; j < lines.length && lines[j].trim() && !/^\S.*:$|^\[|^RESULT/.test(lines[j]); j++) rows.push(cut(lines[j]));
    const head = cut(lines[i - 1]);
    const series = head.slice(1).map((name, k) => {
      const vals = rows.map((r) => num(r[k + 1]));
      if (rows.length < 2 || vals.some((v) => v === null)) return null;
      const max = Math.max(...vals.map(Math.abs)) || 1;
      return { name, bars: rows.map((r, n) => ({ label: r[0], text: r[k + 1], pct: Math.round((Math.abs(vals[n]) / max) * 1000) / 10 })) };
    }).filter(Boolean);
    tables.push({ title: (lines.slice(0, i - 1).reverse().find((l) => /^\[\d+\/\d+\]/.test(l)) || '').replace(/^\[\d+\/\d+\]\s*/, ''), head, rows, series });
  }
  return tables;
}

export const diagramAlt = (md, title) => md.match(/!\[([^\]]+)\]\(diagram\.svg\)/)?.[1] ?? `Diagram: ${title}`;

export function num(cell = '') {
  const of = cell.trim().match(/^([\d,]+) of [\d,]+$/);
  if (of) return Number(of[1].replace(/,/g, ''));
  const m = cell.trim().match(/^[$~≈<>]?\s*(-?[\d,]*\.?\d+)\s*(ms|s|µs|KB|kB|MB|GB|B|%|x|×|px|fps|min|h)?$/);
  return m ? Number(m[1].replace(/,/g, '')) : null;
}

export function pageFor(abs) {
  const p = abs.replace(/\/?(README\.md)?$/, '');
  if (p === 'architecture-kit') return '/book/kit/';
  let m = p.match(/^architecture-kit\/(?:worked-adrs\/)?([a-z0-9-]+)\.md$/);
  if (m) return `/book/kit/${m[1]}/`;
  if (p === 'docs/CHEATSHEET.md') return '/book/cheatsheet/';
  if (p === 'docs/STUDY_PLAN.md') return '/book/plan/';
  if (p === 'docs/COMPANY_MAPPING.md') return '/interview/#loops';
  m = p.match(/^interviews\/(\d{2}-[a-z0-9-]+)\.md$/);
  if (m) return `/book/rounds/${m[1]}/`;
  m = p.match(/^designs\/(\d{2}-[a-z0-9-]+)$/);
  if (m) return `/book/designs/${m[1]}/`;
  return null;
}

function rewriteLinks(md, chapterDir, slugByNum) {
  return md.replace(/\]\(([^)\s]+)\)/g, (all, href) => {
    if (/^(https?:|#|mailto:)/.test(href)) return all;
    if (href === 'diagram.svg') return `](/fdm/diagrams/${path.basename(chapterDir)}.svg)`;
    const [file, hash = ''] = href.split('#');
    const abs = path.posix.normalize(path.posix.join(chapterDir, file)).replace(/^\/+/, '');
    const page = pageFor(abs);
    if (page) return `](${page}${hash ? `#${hash}` : ''})`;
    const ch = href.match(/(?:^|\/)(\d{2,3})-[a-z0-9-]+\/?(?:README\.md)?$/);
    if (ch && slugByNum[ch[1]] && !abs.startsWith('designs/')) return `](/book/${slugByNum[ch[1]]}/)`;
    return `](${/\.[a-z]+$/.test(abs) ? BLOB : TREE}/${abs})`;
  });
}

// Folder names sort as text, so "173-x" comes before "34-x" and "100-x" before "96-x". Sort parts
// and chapters by the number their folder name starts with.
export const byNumber = (a, b) => Number(a.match(/\d+/)[0]) - Number(b.match(/\d+/)[0]);

function chapters(dir) {
  const parts = [];
  const list = [];
  for (const part of fs.readdirSync(path.join(dir, 'chapters')).filter((p) => /^part-\d+$/.test(p)).sort(byNumber)) {
    const readme = read(dir, `chapters/${part}/README.md`);
    const name = readme.match(/^# Part \d+: (.+)$/m)[1].trim();
    const proves = {};
    for (const m of readme.matchAll(/^\| (\d+) \| \[[^\]]+\]\(([^)]+)\) \| (.+) \|$/gm)) proves[m[1]] = m[3].trim();
    const n = Number(part.slice(5));
    parts.push({ n, name });
    for (const ch of fs.readdirSync(path.join(dir, 'chapters', part)).filter((c) => /^\d+-/.test(c)).sort(byNumber)) {
      list.push({ part: n, partName: name, slug: ch, num: ch.split('-')[0], dir: `chapters/${part}/${ch}`, proves: proves[ch.split('-')[0]] || '' });
    }
  }
  const slugByNum = Object.fromEntries(list.map((c) => [c.num, c.slug]));
  const updatedDay = updatedDays();
  for (const c of list) {
    let md = read(dir, `${c.dir}/README.md`);
    const title = md.match(/^# (?:\d+ · )?(.+)$/m)[1].trim();
    const meta = md.match(/^> Level: (L\d)[^\n]*?(?:Builds on: ([^\n]+))?$/m);
    const summary = (md.match(/^> (?!Level:)(.+)$/m) || [, ''])[1].trim();
    const demo = (md.match(/<!-- demo-output:start -->\s*```text\n([\s\S]*?)```\s*<!-- demo-output:end -->/) || [, ''])[1].trimEnd();
    md = md
      .replace(/^# .+\n+/, '')
      .replace(/<!-- casebook:start -->[\s\S]*?<!-- casebook:end -->\s*/, '')
      .replace(/^> .+\n/gm, '')
      .replace(/## Run it[\s\S]*?<!-- demo-output:end -->\s*/, '')
      .trim();
    const svg = read(dir, `${c.dir}/diagram.svg`);
    fs.writeFileSync(path.join(DIAGRAMS, `${c.slug}.svg`), svg);
    const [, w = 800, h = 220] = svg.match(/<svg[^>]*?width="(\d+)"[^>]*?height="(\d+)"/) || [];
    md = md.replace(/!\[[^\]]*\]\(diagram\.svg\)/, `<figure class="book-diagram"><a href="/fdm/diagrams/${c.slug}.svg"><img src="/fdm/diagrams/${c.slug}.svg" alt="${diagramAlt(md, title).replace(/&/g, '&amp;').replace(/"/g, '&quot;')} (opens full size)" width="${w}" height="${h}" loading="lazy"></a></figure>`);
    Object.assign(c, {
      title,
      level: meta ? meta[1] : '',
      buildsOn: meta && meta[2] && !/^none/i.test(meta[2]) ? [...meta[2].matchAll(/\d{2,3}/g)].map((m) => m[0]) : [],
      summary,
      body: rewriteLinks(md, c.dir, slugByNum),
      demo,
      tables: parseDemoTables(demo),
      ...comparisons(demo),
      diagram: { w: Number(w), h: Number(h) },
      source: `${TREE}/${c.dir}`,
      updated: updatedDay(c),
    });
  }
  return { parts, chapters: list };
}

function doc(dir, file, slugByNum) {
  const md = read(dir, file);
  const title = md.match(/^# (?:Design \d+ · )?(.+)$/m)[1].trim();
  const summary = (md.match(/^> (.+)$/m) || [, ''])[1].trim();
  const body = rewriteLinks(md.replace(/^# .+\n+/, ''), path.posix.dirname(file), slugByNum);
  return { title, summary, md, body, source: `${/README\.md$/.test(file) ? TREE : BLOB}/${file.replace(/\/?README\.md$/, '')}` };
}

function docs(dir, slugByNum) {
  const kitDir = path.join(dir, 'architecture-kit');
  const named = (sub) => fs.readdirSync(path.join(kitDir, sub)).filter((f) => f.endsWith('.md') && f !== 'README.md').sort();
  const rows = Object.fromEntries([...read(dir, 'architecture-kit/README.md').matchAll(/^\| \[([^\]]+)\]\(([^)]+)\) \| ([^|]+) \|/gm)].map((m) => [path.basename(m[2], '.md'), { name: m[1].trim(), use: m[3].trim() }]));
  const kitPage = (file, kind) => {
    const slug = path.basename(file, '.md');
    const page = doc(dir, file, slugByNum);
    const row = rows[slug] || {};
    return { slug, kind, ...page, title: kind === 'adr' ? page.title : row.name || page.title, summary: !row.use ? page.summary : kind === 'adr' ? `${row.use.replace(/\.$/, '')}.` : `${row.name}, for ${row.use[0].toLowerCase()}${row.use.slice(1).replace(/\.$/, '')}.` };
  };
  const designs = fs.readdirSync(path.join(dir, 'designs')).filter((d) => /^\d{2}-/.test(d)).sort().map((d) => {
    const page = doc(dir, `designs/${d}/README.md`, slugByNum);
    const demo = (page.md.match(/<!-- demo-output:start -->\s*```text\n([\s\S]*?)```\s*<!-- demo-output:end -->/) || [, ''])[1].trimEnd();
    const tests = [...read(dir, `designs/${d}/${fs.readdirSync(path.join(dir, 'designs', d)).find((f) => f.endsWith('.test.ts'))}`).matchAll(/\bit\(\s*["'`]([^"'`]+)["'`]/g)].map((m) => m[1]);
    const body = page.body.replace(/^> .+\n+/m, '').replace(/## Run it[\s\S]*?<!-- demo-output:end -->\s*/, '');
    return { slug: d, num: d.slice(0, 2), ...page, body, demo, tables: parseDemoTables(demo), tests };
  });
  return {
    kit: { ...doc(dir, 'architecture-kit/README.md', slugByNum), templates: named('.').map((f) => kitPage(`architecture-kit/${f}`, 'template')), adrs: named('worked-adrs').map((f) => kitPage(`architecture-kit/worked-adrs/${f}`, 'adr')) },
    cheatsheet: doc(dir, 'docs/CHEATSHEET.md', slugByNum),
    plan: doc(dir, 'docs/STUDY_PLAN.md', slugByNum),
    loops: doc(dir, 'docs/COMPANY_MAPPING.md', slugByNum),
    designs,
  };
}

function quiz(dir) {
  const ts = read(dir, 'quiz/questions.ts');
  const body = ts.slice(ts.indexOf('= [', ts.indexOf('QUESTIONS')) + 2, ts.lastIndexOf('];') + 1);
  return JSON.parse(body.replace(/,\s*\]$/, ']')).map(([chapter, prompt, options, answer, why]) => ({ chapter, prompt, options, answer, why }));
}

function flashcards(dir) {
  const [, ...rows] = read(dir, 'flashcards/frontend-design-mastery.tsv').trim().split('\n');
  return rows.map((r) => {
    const [q, a, follow, tags = ''] = r.split('\t');
    return { chapter: (tags.match(/ch(\d+)/) || [, ''])[1], q, a, follow };
  });
}

function interviews(dir) {
  return fs.readdirSync(path.join(dir, 'interviews')).filter((f) => /^\d+-.+\.md$/.test(f)).sort().map((f) => {
    const md = read(dir, `interviews/${f}`);
    const sections = md.split(/^## /m).slice(1).map((s) => {
      const [heading, ...rest] = s.split('\n');
      return { heading: heading.trim(), body: rewriteLinks(rest.join('\n').trim(), 'interviews', {}) };
    });
    return {
      slug: f.replace(/\.md$/, ''),
      title: md.match(/^# Interview \d+ · (.+)$/m)[1].trim(),
      chapters: [...((md.match(/Chapters: ([\d, ]+)/) || [, ''])[1]).matchAll(/\d+/g)].map((m) => m[0]),
      sections,
    };
  });
}

export function comparisons(demo) {
  const result = (demo.match(/^RESULT: ([\s\S]*)$/m) || [, ''])[1];
  return {
    compares: [...demo.matchAll(/^\[\d+\/\d+\] (.+)$/gm)].map((m) => m[1].trim()),
    result: result ? result.split(/\n(?=\s{2,}\S)/).map((s) => s.trim().replace(/\s+/g, ' ')) : [],
  };
}

export function challengeBlocks(ts) {
  return ts.split(/^(?=describe\()/m).slice(1).map((code) => ({
    code: code.trimEnd(),
    tests: [...code.matchAll(/\bit\(\s*(["'`])(.+?)\1/g)].map((m) => m[2]),
  }));
}

export function splitDiff(text) {
  return text.split(/^diff --git a\/\S+ b\//m).slice(1).map((chunk) => {
    const file = chunk.slice(0, chunk.indexOf('\n'));
    const diff = chunk.slice(chunk.indexOf('\n@@') + 1).trimEnd();
    const count = (c) => diff.split('\n').filter((l) => l[0] === c).length;
    return { file, added: count('+'), removed: count('-'), diff };
  });
}

function solutionsDiff(dir) {
  if (process.env.FDM_DIR) return execFileSync('git', ['-C', process.env.FDM_DIR, 'diff', '--no-color', FDM_TAG, FDM_SOLUTIONS, '--', 'chapters'], { encoding: 'utf8', maxBuffer: 1 << 26 });
  execFileSync('git', ['-C', dir, 'fetch', '-q', '--depth', '1', 'origin', FDM_SOLUTIONS]);
  return execFileSync('git', ['-C', dir, 'diff', '--no-color', 'HEAD', FDM_SOLUTIONS, '--', 'chapters'], { encoding: 'utf8', maxBuffer: 1 << 26 });
}

function challenges(dir, list) {
  const files = splitDiff(solutionsDiff(dir));
  return list.map((c) => {
    const section = (c.body.split(/^## /m).find((s) => s.startsWith('Challenges\n')) || '');
    const items = [...section.matchAll(/^\d+\. \*\*(.+?)\*\*:? (.+)$/gm)];
    const blocks = challengeBlocks(read(dir, `${c.dir}/challenges.test.ts`));
    if (items.length !== blocks.length) throw new Error(`${c.slug}: ${items.length} challenges in README, ${blocks.length} in challenges.test.ts`);
    const sol = files.filter((f) => f.file.startsWith(`${c.dir}/`)).map((f) => ({ ...f, file: f.file.slice(c.dir.length + 1) }));
    if (!sol.length) throw new Error(`${c.slug}: no reference solution on ${FDM_SOLUTIONS}`);
    return {
      num: c.num,
      slug: c.slug,
      title: c.title,
      part: c.part,
      run: `npx vitest run --config vitest.challenges.config.ts ${c.slug}`,
      src: `${BLOB}/${c.dir}`,
      solutionUrl: `https://github.com/${REPO}/tree/solutions/${c.dir}`,
      items: items.map((m, i) => ({ title: m[1], task: m[2].replace(/^[a-z]/, (l) => l.toUpperCase()), ...blocks[i] })),
      solution: sol,
    };
  });
}

const COUNTS = /^(\d+) claims checked: (\d+) correct, (\d+) fixed, (\d+) tightened, (\d+) softened, (\d+) match the demo\.$/m;
const COUNT_KEYS = ['checked', 'correct', 'fixed', 'tightened', 'softened', 'demo'];
export function checkRecord(md, slugByNum = {}) {
  const cell = (c) => rewriteLinks(c.replace(/\\\|/g, '|').replace(/\[([^\]]+)\]\(…\)/g, '$1').trim(), 'docs/checks', slugByNum);
  return md.split(/^## (?=\d{2,3} · )/m).slice(1).map((sec) => ({
    num: sec.match(/^\d{2,3}/)[0],
    ...Object.fromEntries(sec.match(COUNTS).slice(1).map((v, i) => [COUNT_KEYS[i], Number(v)])),
    claims: [...sec.matchAll(/^\| (\d+) \| (.+) \|$/gm)].map((m) => {
      const cells = m[2].split(/(?<!\\) \| /).map(cell);
      if (cells.length !== 5) throw new Error(`check ${sec.slice(0, 6)} claim ${m[1]}: ${cells.length} cells`);
      const [claim, where, source, verdict, change] = cells;
      return { n: Number(m[1]), claim, where, source, verdict, change };
    }),
  }));
}

function checks(dir, slugByNum) {
  const files = fs.readdirSync(path.join(dir, 'docs/checks')).filter((f) => /^part-\d+\.md$/.test(f)).sort();
  const intro = read(dir, `docs/checks/${files[0]}`);
  return {
    verdicts: intro.match(/Verdicts: (.+)$/m)[1].trim(),
    source: `${TREE}/docs/checks`,
    chapters: files.flatMap((f) => checkRecord(read(dir, `docs/checks/${f}`), slugByNum).map((r) => ({ ...r, slug: slugByNum[r.num], source: `${BLOB}/docs/checks/${f}` }))),
  };
}

const ENGINES = ['chromium', 'firefox', 'webkit'];
export function glossary(md, slugByNum) {
  return [...md.matchAll(/^- \*\*(.+?)\*\*: (.+)$/gm)].map((m) => ({ name: m[1].trim(), def: rewriteLinks(m[2].trim(), 'docs', slugByNum) }));
}

export function labs(dir, slugByNum) {
  if (!fs.existsSync(path.join(dir, 'labs/results.json'))) return null;
  const res = JSON.parse(read(dir, 'labs/results.json'));
  const rows = Object.fromEntries([...read(dir, 'labs/README.md').matchAll(/^\| (\d{2,3}) \| (.+) \| (.+) \|$/gm)].map((m) => [m[1], { claim: m[2].trim(), engines: m[3].trim() }]));
  return {
    run: res.run,
    playwright: res.playwright,
    labs: res.labs.map((l) => ({
      num: l.chapter,
      slug: slugByNum[l.chapter],
      ...rows[l.chapter],
      source: `${BLOB}/${l.file}`,
      checks: l.checks.map((c) => ({ title: c.title.replace(/^lab \d+\s*/i, ''), ...Object.fromEntries(ENGINES.map((e) => [e, c[e]])) })),
      passed: Object.fromEntries(ENGINES.map((e) => [e, l.checks.filter((c) => c[e] === 'passed').length])),
    })),
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dir = source();
  fs.mkdirSync(OUT, { recursive: true });
  fs.rmSync(DIAGRAMS, { recursive: true, force: true });
  fs.mkdirSync(DIAGRAMS, { recursive: true });
  const { parts, chapters: list } = chapters(dir);
  const out = {
    meta: {
      tag: FDM_TAG,
      repo: `https://github.com/${REPO}`,
      chapters: list.length,
      parts: parts.length,
      // Counted, not assumed: not every demo prints three titled comparisons.
      comparisons: list.reduce((n, c) => n + c.compares.length, 0),
      compared: list.filter((c) => c.compares.length).length,
    },
    parts,
    chapters: list,
    quiz: quiz(dir),
    flashcards: flashcards(dir),
    concepts: JSON.parse(read(dir, 'concepts.json')),
    interviews: interviews(dir),
    docs: docs(dir, Object.fromEntries(list.map((c) => [c.num, c.slug]))),
    labs: labs(dir, Object.fromEntries(list.map((c) => [c.num, c.slug]))),
    glossary: glossary(read(dir, 'docs/GLOSSARY.md'), Object.fromEntries(list.map((c) => [c.num, c.slug]))),
    challenges: challenges(dir, list),
    checks: checks(dir, Object.fromEntries(list.map((c) => [c.num, c.slug]))),
  };
  for (const [k, v] of Object.entries(out)) fs.writeFileSync(path.join(OUT, `${k}.json`), JSON.stringify(v) + '\n');
  fs.rmSync(dir, { recursive: true, force: true });
  console.log(`fdm ${FDM_TAG}: ${list.length} chapters, ${out.quiz.length} questions, ${out.flashcards.length} cards, ${out.concepts.length} concepts, ${out.interviews.length} interviews`);
}
