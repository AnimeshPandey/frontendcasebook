// Builds /data/questions.json: the book's quiz plus every live case's checks, one shape for both.
import { createRequire } from 'node:module';
import { parseChecks } from './case-checks.mjs';
import { questionId } from '../src/assets/js/quiz/core.mjs';

const require = createRequire(import.meta.url);
const { chaptersForCase } = require('./fdm-links.js');

// The book grades chapters L3 (foundations) to L6 (staff); the Casebook reads at three levels.
export const BOOK_LEVELS = { L3: 'junior', L4: 'mid', L5: 'mid', L6: 'staff' };

export function buildBank({ cases, tracks, fdm, checksFor }) {
  const chapterBy = Object.fromEntries(fdm.chapters.map((c) => [c.num, c]));
  const casesByChapter = {};
  for (const c of cases) {
    for (const ch of chaptersForCase(c, fdm.concepts, fdm.chapters, 1)) (casesByChapter[ch.num] ||= []).push(c.slug);
  }

  const questions = [];
  for (const c of cases) {
    checksFor(c.slug).forEach((k) => {
      if (k.correct < 0 || k.options.length < 2) return;
      questions.push({
        id: questionId(`case|${c.slug}|${k.question}`),
        source: 'case',
        level: k.level,
        kind: k.kind,
        track: c.track,
        slug: c.slug,
        prompt: k.question,
        options: k.options,
        answer: k.correct,
        why: k.why,
        ...(k.hint ? { hint: k.hint } : {}),
        cases: [c.slug],
      });
    });
  }
  for (const q of fdm.quiz) {
    const ch = chapterBy[q.chapter];
    if (!ch) continue;
    questions.push({
      id: questionId(`book|${q.chapter}|${q.prompt}`),
      source: 'book',
      level: BOOK_LEVELS[ch.level] || 'mid',
      bookLevel: ch.level,
      part: ch.part,
      chapter: q.chapter,
      prompt: q.prompt,
      options: q.options,
      answer: q.answer,
      why: q.why,
      cases: (casesByChapter[q.chapter] || []).slice(0, 3),
    });
  }

  return {
    version: 1,
    bookLevels: BOOK_LEVELS,
    tracks: tracks.filter((t) => cases.some((c) => c.track === t.id)).map(({ id, label }) => ({ id, label })),
    parts: fdm.parts.map(({ n, name }) => ({ n, name })),
    chapters: Object.fromEntries(fdm.chapters.map((c) => [c.num, { slug: c.slug, title: c.title, part: c.part }])),
    cases: Object.fromEntries(cases.map((c) => [c.slug, { title: c.title, track: c.track }])),
    questions,
  };
}

export function liveChecks(caseHtml) {
  return (slug) => parseChecks(caseHtml(slug) || '');
}
