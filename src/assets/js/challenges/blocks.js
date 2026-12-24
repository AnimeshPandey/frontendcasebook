const MARKER = /^( *)\/\* blocks \*\/$/m;

export const assemble = (base, lines) =>
  base.replace(MARKER, (_, pad) => (lines.length ? lines.map((line) => pad + line).join('\n') : `${pad}// nothing here yet`));

export const validOrder = (order, count) =>
  (Array.isArray(order) ? [...new Set(order)].filter((i) => Number.isInteger(i) && i >= 0 && i < count) : []);

const make = (tag, props = {}, ...kids) => {
  const el = Object.assign(document.createElement(tag), props);
  el.append(...kids);
  return el;
};

export function createBlocks(host, { stage, order, say, onChange }) {
  const lines = [...stage.blocks, ...stage.extra];
  const shelf = lines.map((_, i) => i).sort((a, b) => (lines[a] < lines[b] ? -1 : 1));
  let picked = validOrder(order, lines.length);

  const placed = make('ol', { className: 'ch-placed' });
  const pool = make('ul', { className: 'ch-pool' });
  const poolTitle = make('p', { className: 'ch-label', tabIndex: -1 });
  const empty = make('p', { className: 'ch-quiet ch-placed__empty', textContent: 'Pick a block below to put it here.' });
  host.replaceChildren(
    make('p', {}, 'Build the function from these blocks. Some of them are wrong, so leave those out.'),
    make('div', { className: 'ch-function' },
      make('code', { textContent: `${stage.fn.replace(/^(async )?/, '$1function ')} {` }), empty, placed, make('code', { textContent: '}' })),
    poolTitle, pool,
  );

  const commit = (next, message, focus) => {
    picked = next;
    render();
    say(message);
    onChange(picked);
    (host.querySelector(focus) ?? poolTitle).focus();
  };

  const move = (block, by) => {
    const from = picked.indexOf(block);
    const to = from + by;
    if (to < 0 || to >= picked.length) return;
    const next = [...picked];
    next.splice(from, 1);
    next.splice(to, 0, block);
    commit(next, `Moved to line ${to + 1} of ${next.length}`, `[data-block="${block}"] [data-by="${by}"]`);
  };

  function control(block, label, text, props) {
    const button = make('button', { type: 'button', className: 'ch-btn ch-btn--icon', textContent: text, ...props });
    button.setAttribute('aria-label', label);
    return button;
  }

  function row(block, i) {
    const li = make('li', { className: 'ch-block' });
    li.dataset.block = block;
    const up = control(block, `Move line ${i + 1} up`, '↑', { onclick: () => move(block, -1) });
    const down = control(block, `Move line ${i + 1} down`, '↓', { onclick: () => move(block, 1) });
    up.dataset.by = -1;
    down.dataset.by = 1;
    up.setAttribute('aria-disabled', i === 0);
    down.setAttribute('aria-disabled', i === picked.length - 1);
    const out = control(block, `Take line ${i + 1} out`, '✕', {
      onclick: () => commit(picked.filter((b) => b !== block), `Taken out. ${picked.length - 1} left`, `[data-add="${block}"]`),
    });
    const grip = make('span', { className: 'ch-grip', textContent: '⠿' });
    grip.setAttribute('aria-hidden', 'true');
    grip.addEventListener('pointerdown', (e) => drag(e, block, li, grip));
    li.append(make('code', { textContent: lines[block] }), make('span', { className: 'ch-block__tools' }, grip, up, down, out));
    return li;
  }

  function drag(e, block, li, grip) {
    if (e.button) return;
    e.preventDefault();
    grip.setPointerCapture(e.pointerId);
    li.classList.add('is-dragged');
    const follow = (ev) => {
      const over = [...placed.children].find((el) => {
        const box = el.getBoundingClientRect();
        return el !== li && ev.clientY > box.top && ev.clientY < box.bottom;
      });
      if (!over) return;
      const box = over.getBoundingClientRect();
      const below = ev.clientY > box.top + box.height / 2;
      const isNext = li.compareDocumentPosition(over) & Node.DOCUMENT_POSITION_FOLLOWING;
      // The others move around the dragged row: moving the row itself would drop the pointer.
      if (below && isNext) while (li.previousElementSibling !== over) li.before(li.nextElementSibling);
      if (!below && !isNext) while (li.nextElementSibling !== over) li.after(li.previousElementSibling);
    };
    const drop = (ev) => {
      if (ev.type === 'pointerup') follow(ev);
      grip.removeEventListener('pointermove', follow);
      grip.removeEventListener('pointerup', drop);
      grip.removeEventListener('pointercancel', drop);
      const next = [...placed.children].map((el) => Number(el.dataset.block));
      commit(next, `Moved to line ${next.indexOf(block) + 1} of ${next.length}`, `[data-block="${block}"] [data-by="1"]`);
    };
    grip.addEventListener('pointermove', follow);
    grip.addEventListener('pointerup', drop);
    grip.addEventListener('pointercancel', drop);
  }

  function render() {
    placed.replaceChildren(...picked.map(row));
    empty.hidden = picked.length > 0;
    const left = shelf.filter((i) => !picked.includes(i));
    pool.replaceChildren(...left.map((block) => {
      const button = make('button', {
        type: 'button', className: 'ch-pool__block',
        onclick: () => {
          const next = left[left.indexOf(block) + 1] ?? left[left.indexOf(block) - 1];
          commit([...picked, block], `Added as line ${picked.length + 1}`, `[data-add="${next}"]`);
        },
      }, make('code', { textContent: lines[block] }));
      button.dataset.add = block;
      return make('li', {}, button);
    }));
    poolTitle.textContent = left.length ? `Blocks to choose from (${left.length})` : 'No blocks left';
  }
  render();
  return { lines: () => picked.map((i) => lines[i]) };
}
