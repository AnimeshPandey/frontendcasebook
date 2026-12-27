import { wireToggleDemo } from './_demo-utils.js';

// Does by hand what React does: a new component type means a new element, the same type means the same one.
export function initDemo(root) {
  let fixed = false;

  const draw = (vp) => {
    vp.innerHTML = `
      <label class="dk-fs-13" for="focus-name">Type your name</label>
      <div class="dk-mt-8" data-slot></div>
      <p class="dk-mt-10 dk-fs-13 dk-lh-15" role="status" data-out></p>`;
    const slot = vp.querySelector('[data-slot]');
    const out = vp.querySelector('[data-out]');
    let made = 0;
    let typed = 0;
    const tell = () => {
      out.textContent = `Letters typed: ${typed}. Input elements created: ${made}.`;
    };
    const make = (value) => {
      made += 1;
      const input = document.createElement('input');
      input.id = 'focus-name';
      input.type = 'text';
      input.autocomplete = 'off';
      input.value = value;
      input.className = 'dk-w-full dk-fs-16 dk-p-8-10';
      input.addEventListener('input', () => {
        typed += 1;
        // Broken: "Field" is a new function on this render, so the old input is thrown away.
        if (!fixed) input.replaceWith(make(input.value));
        tell();
      });
      return input;
    };
    slot.append(make(''));
    tell();
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => { fixed = false; draw(vp); },
    renderFixed: (vp) => { fixed = true; draw(vp); },
  });
}
