// Loads the index once and hands queries to the engine. Nothing typed leaves the browser.
import { createEngine } from './search-engine.mjs';

export function createSearch(fetchImpl, url = '/assets/search-index.json') {
  let engine;
  const loadIndex = () => {
    engine ??= fetchImpl(url)
      .then((res) => (res.ok ? res.json() : {}))
      .catch(() => ({}))
      .then((index) => createEngine(index));
    return engine;
  };
  const find = (query, options) =>
    String(query || '').trim()
      ? loadIndex().then((e) => e.find(query, options))
      : Promise.resolve({ query: '', results: [], strong: false, terms: [] });
  return { find, loadIndex, search: (query, options) => find(query, options).then((r) => r.results) };
}

if (typeof window !== 'undefined') window.CasebookSearch = createSearch((url) => fetch(url));
