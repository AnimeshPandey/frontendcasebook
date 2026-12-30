export default [
  {
    id: "short",
    name: "On a short page the footer is at the bottom",
    async run(t) {
      const frame = document.querySelector('.frame');
      const box = (el) => el.getBoundingClientRect();
      const footer = frame.querySelector('footer');
      t.equal(Math.round(box(footer).bottom), Math.round(box(frame).bottom), 'footer bottom');
      frame.style.height = '500px';
      const taller = [Math.round(box(footer).bottom), Math.round(box(frame).bottom)];
      frame.style.height = '';
      t.equal(taller[0], taller[1], 'footer bottom on a taller screen');
    },
  },
  {
    id: "header",
    name: "The header and footer keep their own height",
    async run(t) {
      const frame = document.querySelector('.frame');
      const box = (el) => el.getBoundingClientRect();
      t.ok(box(frame.querySelector('header')).height < 60, 'header is not stretched');
      t.ok(box(frame.querySelector('footer')).height < 60, 'footer is not stretched');
    },
  },
  {
    id: "long",
    name: "On a long page the footer follows the text",
    async run(t) {
      const frame = document.querySelector('.frame');
      const box = (el) => el.getBoundingClientRect();
      const main = frame.querySelector('main');
      const before = main.innerHTML;
      main.innerHTML = '<p>One line of a long order history.</p>'.repeat(30);
      const last = box(main.lastElementChild).bottom;
      const footerTop = box(frame.querySelector('footer')).top;
      const pageBottom = box(frame.querySelector('.page')).bottom;
      const footerBottom = box(frame.querySelector('footer')).bottom;
      main.innerHTML = before;
      t.ok(footerTop >= last - 1, 'the footer does not cover the text');
      t.ok(footerBottom <= pageBottom + 1, 'the page grows to hold the footer');
    },
  },
];
