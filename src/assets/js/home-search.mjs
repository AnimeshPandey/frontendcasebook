// Results appear under the home page box as you type. Without this the form still opens /search/.
import { createSearch } from './casebook-search.mjs';
import { liveResults } from './search-ui.mjs';

const root = document.querySelector('.home-bug');
if (root) {
  liveResults({
    root,
    input: root.querySelector('#home-bug-q'),
    status: root.querySelector('[data-live-status]'),
    list: root.querySelector('[data-live-results]'),
    find: createSearch((url) => fetch(url)).find,
  });
}
