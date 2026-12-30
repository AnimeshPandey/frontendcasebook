export default [
  {
    id: "centre",
    name: "A short panel is in the middle",
    async run(t) {
      const frame = document.querySelector('.frame');
      const box = (el) => el.getBoundingClientRect();
      frame.style.width = '400px';
      const back = box(frame.querySelector('.backdrop'));
      const panel = box(frame.querySelector('.panel'));
      t.ok(Math.abs((panel.top - back.top) - (back.bottom - panel.bottom)) < 2, 'equal space above and below');
      t.ok(Math.abs((panel.left - back.left) - (back.right - panel.right)) < 2, 'equal space left and right');
    },
  },
  {
    id: "top",
    name: "The top of a tall panel can be reached",
    async run(t) {
      const frame = document.querySelector('.frame');
      const box = (el) => el.getBoundingClientRect();
      frame.style.width = '400px';
      const panel = frame.querySelector('.panel');
      const added = Array.from({ length: 12 }, (_, i) => Object.assign(document.createElement('p'), { textContent: `Clause ${i + 1}.` }));
      panel.append(...added);
      const backdrop = frame.querySelector('.backdrop');
      backdrop.scrollTop = 0;
      const above = Math.round(box(panel).top - box(backdrop).top);
      const scrolls = backdrop.scrollHeight >= panel.offsetHeight;
      const clipped = panel.scrollHeight > panel.clientHeight + 1 && !['auto', 'scroll'].includes(getComputedStyle(panel).overflowY);
      added.forEach((p) => p.remove());
      t.ok(!clipped, 'no text is cut off inside the panel');
      t.ok(above >= 0, `the panel starts inside the box (${above}px)`);
      t.ok(scrolls, 'the box scrolls far enough to show all of it');
    },
  },
];
