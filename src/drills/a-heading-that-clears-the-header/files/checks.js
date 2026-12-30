export default [
  {
    id: "lands",
    name: "A jumped-to heading is fully below the header",
    async run(t) {
      const doc = document.querySelector('.doc');
      const bar = doc.querySelector('.bar');
      for (const heading of doc.querySelectorAll('h2')) {
        doc.scrollTop = 0;
        heading.scrollIntoView({ block: 'start' });
        const box = bar.getBoundingClientRect();
        t.equal(Math.round(box.height) >= 48 && Math.abs(box.top - doc.getBoundingClientRect().top) < 2, true, heading.id + ': the header is still there, at the top of the box');
        const gap = heading.getBoundingClientRect().top - box.bottom;
        const atEnd = doc.scrollTop >= doc.scrollHeight - doc.clientHeight - 1;
        t.equal(gap > -1 && (atEnd || gap < 24), true, heading.id + ': heading starts just below the header, gap was ' + Math.round(gap));
      }
      doc.scrollTop = 0;
    },
  },
  {
    id: "space",
    name: "No space was added to the page",
    async run(t) {
      const doc = document.querySelector('.doc');
      doc.scrollTop = 0;
      const heading = doc.querySelector('#returns');
      const before = heading.previousElementSibling.getBoundingClientRect();
      t.equal(Math.round(heading.getBoundingClientRect().top - before.bottom), 0, 'space above the Returns heading');
    },
  },
];
