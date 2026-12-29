// Loads the index once and hands queries to the engine. Nothing typed leaves the browser.
import { createEngine } from './search-engine.mjs';

export function createSearch(fetchImpl, url = '/assets/search-index.json') {
  let engine;
  // Exercises, and tools, challenges, posts, terms and tapes, are searched on their own, so they
  // never push a case or a guide out of the results.
  let exercises;
  let others;
  const loadIndex = () => {
    engine ??= fetchImpl(url)
      .then((res) => (res.ok ? res.json() : {}))
      .catch(() => ({}))
      .then((index) => {
        exercises = createEngine({ guides: index.drills }, index.synonyms);
        others = createEngine({ guides: index.more }, index.synonyms);
        return createEngine(index);
      });
    return engine;
  };
  const find = (query, options) =>
    String(query || '').trim()
      ? loadIndex().then((e) => {
          const drills = exercises.find(query, { limit: 4 });
          const more = others.find(query, { limit: 6 });
          return { ...e.find(query, options), drills: drills.strong ? drills.results : [], more: more.strong ? more.results : [] };
        })
      : Promise.resolve({ query: '', results: [], strong: false, terms: [] });
  return { find, loadIndex, search: (query, options) => find(query, options).then((r) => r.results) };
}

if (typeof window !== 'undefined') window.CasebookSearch = createSearch((url) => fetch(url));
