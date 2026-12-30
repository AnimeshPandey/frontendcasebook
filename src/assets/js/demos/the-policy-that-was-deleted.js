import { wireToggleDemo } from './_demo-utils.js';
import { status } from './kit/kit.js';

// Yesterday's copy of the wiki, and the wiki this morning.
const INDEX = {
  'holiday-returns': 'Chairs bought in the holiday sale can be returned for 60 days.',
  returns: 'Chairs can be returned for 30 days.',
  delivery: 'Delivery takes five working days.',
};
const WIKI = {
  returns: 'Chairs can be returned for 30 days.',
  delivery: 'Delivery takes three working days.',
};
export const QUESTION = 'My chair is from the holiday sale. Can I return it after 45 days?';

export function play({ removals, cutShort = false }) {
  const index = new Map(Object.entries(INDEX));
  const log = ['The sync asks which pages were edited since last night. The wiki names 1 page: delivery.'];
  index.set('delivery', WIKI.delivery);
  log.push('delivery is copied into the index again.');

  if (removals) {
    const listed = cutShort ? ['delivery'] : Object.keys(WIKI);
    if (cutShort) {
      log.push('It asks for every page. The list stops half way, after delivery.', 'Nothing is removed, and someone is told.');
    } else {
      const gone = [...index.keys()].filter((id) => !listed.includes(id));
      gone.forEach((id) => index.delete(id));
      log.push(`It asks for every page. The wiki names ${listed.length}: ${listed.join(', ')}.`, `${gone.join(', ')} is not on the list, so it leaves the index.`);
    }
  } else {
    log.push('The sync reports success, 1 page updated.');
  }

  // A search over three pages: the holiday page matches the question best while it is there.
  const source = index.has('holiday-returns') ? 'holiday-returns' : 'returns';
  const answer = source === 'holiday-returns'
    ? 'Yes. Holiday sale chairs can be returned for 60 days.'
    : 'No. Chairs can be returned for 30 days.';
  return { log, ids: [...index.keys()], source, answer, deleted: !(source in WIKI) };
}

export function initDemo(root) {
  const flags = { cutShort: false };
  let removals = true;

  const draw = (vp) => {
    if (!vp.querySelector('[data-out]')) {
      vp.innerHTML = `
        <div><label class="dk-check"><input type="checkbox" data-flag="cutShort"> <span>The list of pages arrives only half</span></label></div>
        <div class="dk-mt-10 dk-fs-13 dk-lh-15" data-out></div>`;
      vp.addEventListener('change', (event) => {
        const flag = event.target.dataset?.flag;
        if (!(flag in flags)) return;
        flags[flag] = event.target.checked;
        draw(vp);
      });
    }
    const { log, ids, source, answer, deleted } = play({ removals, ...flags });
    const verdict = !deleted ? status('The answer comes from a page that still exists.', 'ok')
      : status(removals ? 'The deleted page is still there, and the sync said so.' : 'The answer comes from a deleted page, and nobody is told.', removals ? 'warn' : 'bad');
    vp.querySelector('[data-out]').innerHTML = `
      <ol class="dk-m-0">${log.map((line) => `<li>${line}</li>`).join('')}</ol>
      <p class="dk-m-0 dk-mt-10">Pages in the index. <strong>${ids.join(', ')}</strong></p>
      <p class="dk-m-0 dk-mt-10">${QUESTION}</p>
      <p class="dk-m-0 dk-mt-10"><strong>${answer}</strong> Source: ${source}.</p>
      <p class="dk-m-0 dk-mt-10" role="status">${verdict}</p>`;
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => { removals = false; draw(vp); },
    renderFixed: (vp) => { removals = true; draw(vp); },
  });
}
