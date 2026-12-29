export default [
  {
    id: "small",
    name: "In a narrow card it is 1.25rem",
    async run(t) {
      const frame = document.querySelector('.frame');
      frame.style.width = '200px';
      t.equal(Math.round(parseFloat(getComputedStyle(frame.querySelector('h2')).fontSize)), 20, 'font size at 200px');
    },
  },
  {
    id: "wide",
    name: "In a wide card it stops at 2.5rem",
    async run(t) {
      const frame = document.querySelector('.frame');
      frame.style.width = '800px';
      t.equal(Math.round(parseFloat(getComputedStyle(frame.querySelector('h2')).fontSize)), 40, 'font size at 800px');
      frame.style.width = '1400px';
      t.equal(Math.round(parseFloat(getComputedStyle(frame.querySelector('h2')).fontSize)), 40, 'font size at 1400px');
    },
  },
  {
    id: "between",
    name: "In between it follows the card",
    async run(t) {
      const frame = document.querySelector('.frame');
      frame.style.width = '500px';
      const size = parseFloat(getComputedStyle(frame.querySelector('h2')).fontSize);
      t.ok(size > 24 && size < 36, `font size at 500px is between the limits (${Math.round(size)}px)`);
    },
  },
  {
    id: "reader",
    name: "A reader with larger text gets larger text",
    async run(t) {
      const frame = document.querySelector('.frame');
      frame.style.width = '200px';
      document.documentElement.style.fontSize = '32px';
      const size = Math.round(parseFloat(getComputedStyle(frame.querySelector('h2')).fontSize));
      frame.style.width = '660px';
      const large = parseFloat(getComputedStyle(frame.querySelector('h2')).fontSize);
      document.documentElement.style.fontSize = '';
      const usual = parseFloat(getComputedStyle(frame.querySelector('h2')).fontSize);
      t.equal(size, 40, 'font size at 200px with a 32px root');
      t.ok(large >= usual * 1.2, `at 660px a 32px root makes it clearly larger (${Math.round(usual)}px, then ${Math.round(large)}px)`);
    },
  },
];
