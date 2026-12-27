import { wireToggleDemo } from './_demo-utils.js';
import { btn } from './kit/kit.js';

const characters = new Intl.Segmenter(undefined, { granularity: 'grapheme' });

// The first few characters of a name, for a small avatar or a preview.
export function shorten(text, limit, byCharacter) {
  if (!byCharacter) return { kept: text.slice(0, limit), count: text.length };
  const parts = Array.from(characters.segment(text), (part) => part.segment);
  return { kept: parts.slice(0, limit).join(''), count: parts.length };
}

export function initDemo(root) {
  const draw = (vp, fixed) => {
    vp.innerHTML = `
      <label class="dk-block dk-fs-13" for="cbk-name">Display name</label>
      <input class="dk-w-full dk-border-box dk-fs-16 dk-p-8-10 dk-border dk-r-8 dk-bg dk-ink" id="cbk-name" value="Al👨‍👩‍👧" autocomplete="off">
      <div class="dk-mt-10">${btn('Keep the first 3', 'data-cut', true)}</div>
      <p class="dk-mt-10 dk-fs-13 dk-lh-15" role="status" data-out></p>`;
    const input = vp.querySelector('#cbk-name');
    vp.querySelector('button[data-cut]').addEventListener('click', () => {
      const { kept, count } = shorten(input.value, 3, fixed);
      const out = vp.querySelector('[data-out]');
      out.textContent = '';
      const line = document.createElement('strong');
      // A cut is clean when it lands where a character ends.
      const ends = new Set([0, input.value.length]);
      for (const part of characters.segment(input.value)) ends.add(part.index);
      const whole = ends.has(kept.length);
      line.className = whole ? 'dk-ok dk-break-all' : 'dk-bad dk-break-all';
      line.textContent = `Counted ${count}. Kept: ${kept}`;
      out.append(line);
      if (!whole) out.append(document.createTextNode(' A character was cut apart.'));
    });
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, false),
    renderFixed: (vp) => draw(vp, true),
  });
}
