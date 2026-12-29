export default [
  {
    id: "head",
    name: "The header row stays at the top",
    async run(t) {
      const frame = document.querySelector('.frame');
      const box = (el) => el.getBoundingClientRect();
      frame.style.width = '320px';
      const scroller = frame.querySelector('.scroller');
      scroller.scrollTop = 300;
      scroller.scrollLeft = 0;
      t.equal(Math.round(box(scroller.querySelector('thead th')).top - box(scroller).top), 0, 'header distance from the top');
      scroller.scrollTop = 0;
    },
  },
  {
    id: "name",
    name: "The name column stays at the left",
    async run(t) {
      const frame = document.querySelector('.frame');
      const box = (el) => el.getBoundingClientRect();
      frame.style.width = '320px';
      const scroller = frame.querySelector('.scroller');
      scroller.scrollLeft = 200;
      t.equal(Math.round(box(scroller.querySelector('tbody th')).left - box(scroller).left), 0, 'name distance from the left');
      scroller.scrollLeft = 0;
    },
  },
  {
    id: "corner",
    name: "The corner stays on top of both",
    async run(t) {
      const frame = document.querySelector('.frame');
      const box = (el) => el.getBoundingClientRect();
      frame.style.width = '320px';
      const scroller = frame.querySelector('.scroller');
      scroller.scrollIntoView({ block: 'nearest' });
      scroller.scrollTop = 300;
      scroller.scrollLeft = 200;
      const corner = scroller.querySelector('thead th');
      const area = box(scroller);
      t.equal(document.elementFromPoint(area.left + 5, area.top + 5)?.textContent, corner.textContent, 'what is in the corner');
      scroller.scrollTop = 0;
      scroller.scrollLeft = 0;
    },
  },
];
