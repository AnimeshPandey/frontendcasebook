export default [
  {
    id: "beside",
    name: "Side by side when there is room",
    async run(t) {
      const frame = document.querySelector('.frame');
      const box = (el) => el.getBoundingClientRect();
      frame.style.width = '800px';
      const nav = box(frame.querySelector('nav'));
      const main = box(frame.querySelector('main'));
      t.ok(Math.abs(nav.top - main.top) < 1, 'same row');
      t.ok(nav.width >= 199 && nav.width <= 210, `sidebar stays about 200px (${Math.round(nav.width)})`);
    },
  },
  {
    id: "below",
    name: "Stacked when the content would be squeezed",
    async run(t) {
      const frame = document.querySelector('.frame');
      const box = (el) => el.getBoundingClientRect();
      frame.style.width = '500px';
      const nav = box(frame.querySelector('nav'));
      const main = box(frame.querySelector('main'));
      t.ok(main.top >= nav.bottom, 'content below the sidebar');
      t.equal([Math.round(nav.width), Math.round(main.width)], [500, 500], 'both full width');
    },
  },
  {
    id: "edge",
    name: "They change over where 60% is reached",
    async run(t) {
      const frame = document.querySelector('.frame');
      const box = (el) => el.getBoundingClientRect();
      frame.style.width = '560px';
      const main = frame.querySelector('main');
      const nav = frame.querySelector('nav');
      t.ok(Math.abs(box(nav).top - box(main).top) < 1 && box(main).width >= 335, `side by side at 560px (content ${Math.round(box(main).width)}px)`);
      frame.style.width = '520px';
      t.ok(box(main).top >= box(nav).bottom, 'stacked at 520px');
    },
  },
];
