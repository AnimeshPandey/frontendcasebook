#!/usr/bin/env node
/**
 * Scores the drafting pipeline on the eval set (evals/eval-set.json). Run it before changing the prompt, the model or a validator.
 *
 *   node scripts/content/eval-drafts.mjs            offline: known-good answers must pass, seeded bad drafts must fail
 *   node scripts/content/eval-drafts.mjs --write    also records the scores in evals/results.json
 *   node scripts/content/eval-drafts.mjs --model    drafts every eval case blind and scores the drafts (paid; needs ANTHROPIC_API_KEY)
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { caseDraft, readCaseHtml } from './lib/case-source.mjs';
import { validateDraft, validateCheck } from './lib/validate-draft.mjs';
import { parseChecks } from '../../lib/case-checks.mjs';

const DIR = resolve(dirname(fileURLToPath(import.meta.url)), 'evals');
const { slugs } = JSON.parse(readFileSync(resolve(DIR, 'eval-set.json'), 'utf8'));
const clone = (x) => structuredClone(x);
const ch = (d, id) => d.chapters.find((c) => c.chapter === id);

// Each seeded fault breaks one rule a careless draft breaks.
export const DRAFT_FAULTS = {
  'missing chapter': (d) => { d.chapters = d.chapters.filter((c) => c.chapter !== 'concept'); },
  'em dash': (d) => { ch(d, 'hook').tones.junior[0] += ' It fails — every time.'; },
  'TODO left in': (d) => { ch(d, 'story-1').tones.mid[0] = 'TODO(x): story copy.'; },
  'over budget': (d) => { const t = ch(d, 'fe-depth').tones; t.staff = Array(5).fill(t.staff.join(' ')); },
  'one text resized': (d) => { const t = ch(d, 'concept').tones; t.mid = [...t.junior]; t.staff = [...t.junior]; },
  'junior too dense': (d) => { for (const c of d.chapters) if (c.chapter !== 'takeaway') c.tones.junior = ['Asynchronous reconciliation necessitates comprehensive understanding of intermediate representational transformations, particularly regarding concurrent prioritisation heuristics and memoisation invalidation characteristics across hierarchical component abstractions.']; },
  'Markdown syntax': (d) => { ch(d, 'hook').tones.mid[0] += ' Call `useEffect` here.'; },
  'boilerplate': (d) => { ch(d, 'takeaway').tones.mid = ['Connect the principle to your component API.']; },
  'story claimed real': (d) => { ch(d, 'story-1').tones.junior[0] += ' This is a true story.'; },
};
export const CHECK_FAULTS = {
  'no correct option': (c) => { c.correct = -1; },
  'all of the above': (c) => { c.options[(c.correct + 1) % c.options.length] = 'All of the above'; },
  'repeated option': (c) => { c.options[(c.correct + 1) % c.options.length] = c.options[c.correct]; },
  'right answer is the long one': (c) => { c.options[c.correct] = `${c.options[c.correct]} ${'because of how the browser schedules work. '.repeat(4)}`; },
  'two options': (c) => { c.options = [c.options[c.correct], c.options[(c.correct + 1) % c.options.length]]; c.correct = 0; },
};

export function offline() {
  const rows = slugs.map((slug) => {
    const html = readCaseHtml(slug);
    const gold = caseDraft(html);
    const checks = parseChecks(html);
    const goldProblems = [...validateDraft(gold), ...checks.flatMap((c, i) => validateCheck(c, `check ${i + 1}`))];
    const missed = Object.entries(DRAFT_FAULTS).filter(([, f]) => { const d = clone(gold); f(d); return !validateDraft(d).length; }).map(([k]) => k);
    const missedChecks = checks.length ? Object.entries(CHECK_FAULTS).filter(([, f]) => { const c = clone(checks[0]); f(c); return !validateCheck(c).length; }).map(([k]) => k) : [];
    return { slug, checks: checks.length, goldProblems, missed, missedChecks };
  });
  const seeded = rows.reduce((n, r) => n + Object.keys(DRAFT_FAULTS).length + (r.checks ? Object.keys(CHECK_FAULTS).length : 0), 0);
  const caught = seeded - rows.reduce((n, r) => n + r.missed.length + r.missedChecks.length, 0);
  return {
    mode: 'offline',
    goodPassed: `${rows.filter((r) => !r.goldProblems.length).length}/${rows.length}`,
    badRejected: `${caught}/${seeded}`,
    rows,
  };
}

async function withModel() {
  const { default: Anthropic } = await import('@anthropic-ai/sdk');
  const { draftCase } = await import('./draft-case-prose.mjs');
  const { loadManifestCase } = await import('../social/lib/content.mjs');
  const outDir = resolve(DIR, 'out');
  const client = new Anthropic();
  const rows = [];
  for (const slug of slugs) {
    // Drafted blind from the brief, as if the case were still an idea.
    const result = await draftCase(client, { ...loadManifestCase(slug), status: 'idea' }, { force: true, outDir });
    const draft = result === 'drafted' ? JSON.parse(readFileSync(resolve(outDir, `${slug}-prose.json`), 'utf8')) : null;
    rows.push({ slug, result, problems: draft ? draft.problems : ['no draft'] });
  }
  return { mode: 'model', draftsPassed: `${rows.filter((r) => !r.problems.length).length}/${rows.length}`, rows };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = new Set(process.argv.slice(2));
  const result = { at: new Date().toISOString().slice(0, 10), ...(args.has('--model') ? await withModel() : offline()) };
  console.log(JSON.stringify(result, null, 2));
  if (args.has('--write')) {
    mkdirSync(DIR, { recursive: true });
    writeFileSync(resolve(DIR, `results-${result.mode}.json`), `${JSON.stringify(result, null, 2)}\n`);
  }
  const whole = (s) => { const [a, b] = s.split('/'); return a === b; };
  process.exit(result.mode === 'offline' && !(whole(result.goodPassed) && whole(result.badRejected)) ? 1 : 0);
}
