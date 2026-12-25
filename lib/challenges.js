const fs = require('fs');
const path = require('path');
const manifest = require('../src/_data/manifest.json');

const ROOT = path.join(__dirname, '../src/challenges');
const LEVELS = ['junior', 'mid', 'staff'];

const readDir = (dir) => Object.fromEntries(fs.readdirSync(dir).map((f) => [f, fs.readFileSync(path.join(dir, f), 'utf8')]));

function liveCase(slug) {
  const found = manifest.cases.find((c) => c.slug === slug && c.status === 'live');
  return found && { title: found.title, url: `/${slug}/` };
}

const MARKER = /^( *)\/\* blocks \*\/$/m;
const fill = (base, lines) => base.replace(MARKER, (_, pad) => lines.map((line) => pad + line).join('\n'));

function loadLadder(slug) {
  const dir = path.join(ROOT, slug, 'practice');
  if (!fs.existsSync(path.join(dir, 'ladder.json'))) return null;
  const read = (f) => fs.readFileSync(path.join(dir, f), 'utf8');
  const ladder = JSON.parse(read('ladder.json'));
  const checks = require(path.join(dir, 'checks.js')).default;
  return {
    ...ladder,
    checks: { source: read('checks.js'), names: Object.fromEntries(checks.map((c) => [c.id, c.name])) },
    rungs: Object.fromEntries(Object.entries(ladder.rungs).map(([id, rung]) => [id, {
      ...rung, edit: 'show.js', files: Object.fromEntries(Object.entries(rung.files).map(([name, f]) => [name, read(f)])),
    }])),
  };
}

function loadChallenge(slug) {
  const dir = path.join(ROOT, slug);
  const read = (f) => fs.readFileSync(path.join(dir, f), 'utf8');
  const data = JSON.parse(read('challenge.json'));
  const starter = readDir(path.join(dir, 'starter'));
  const solutions = Object.fromEntries(LEVELS.map((level) => [level, readDir(path.join(dir, 'solutions', level))]));
  const tests = require(path.join(dir, 'tests.js')).default.map(({ run, case: caseSlug, ...test }) => ({ ...test, case: caseSlug && liveCase(caseSlug) }));
  const stages = data.stages.map((stage, i) => ({ ...stage, number: i + 1, tests: tests.filter((t) => t.stage === i + 1) }));
  return {
    ...data, slug, starter, solutions, stages, tests,
    cases: data.cases.map(liveCase).filter(Boolean),
    practice: fs.existsSync(path.join(dir, 'practice', 'ladder.json')) ? JSON.parse(read('practice/ladder.json')) : null,
    client: {
      slug, noun: data.noun, dark: data.dark ?? 0, longest: Boolean(data.longest), demoSeconds: data.demoSeconds ?? 0, minutes: data.minutes, goal: data.goal, given: data.given, starter, tests,
      agent: Object.values(starter).some((code) => code.includes('casebook/agent')),
      stages: data.stages.map(({ title, phone }) => {
        const { blocks } = phone.blocks ? { blocks: [] } : data.stages.find((s) => s.phone.blocks && s.phone.base === phone.base)?.phone ?? { blocks: [] };
        const base = read(phone.base);
        return { title, base: blocks.length ? fill(base, blocks) : base, files: Object.fromEntries(Object.entries(phone.files ?? {}).map(([name, f]) => [name, read(f)])), fn: phone.fn, blocks: phone.blocks, extra: phone.extra };
      }),
      demo: solutions[data.demo],
      tape: read('tape.js'),
      testSource: read('tests.js'),
      review: { brief: data.brief, stages: data.stages.map((s) => `${s.title}. ${s.text}`), rubric: data.rubric },
    },
  };
}

module.exports = { loadChallenge, loadLadder, LEVELS };
