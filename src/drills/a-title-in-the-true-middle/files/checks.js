export default [
  {
    id: "centre",
    name: "The title is centred on the bar",
    async run(t) {
      const frame = document.querySelector('.frame');
      const box = (el) => el.getBoundingClientRect();
      frame.style.width = '520px';
      const bar = frame.querySelector('.bar');
      const r = document.createRange();
      r.selectNodeContents(bar.querySelector('h2'));
      const title = r.getBoundingClientRect();
      const mid = (b) => (b.left + b.right) / 2;
      t.ok(Math.abs(mid(title) - mid(box(bar))) <= 1.5, 'title centre matches bar centre');
      const back = bar.querySelector('.back');
      const before = back.textContent;
      back.textContent = 'All invoices';
      r.selectNodeContents(bar.querySelector('h2'));
      const moved = r.getBoundingClientRect();
      const clear = moved.left >= box(back).right && moved.right <= box(bar.querySelector('.actions')).left;
      back.textContent = before;
      t.ok(Math.abs(mid(moved) - mid(box(bar))) <= 1.5, 'still centred when a button changes');
      t.ok(clear, 'the title covers neither button');
    },
  },
  {
    id: "sides",
    name: "The buttons sit at each end",
    async run(t) {
      const frame = document.querySelector('.frame');
      const box = (el) => el.getBoundingClientRect();
      frame.style.width = '520px';
      const bar = frame.querySelector('.bar');
      const style = getComputedStyle(bar);
      t.equal(Math.round(box(bar.querySelector('.back')).left), Math.round(box(bar).left + parseFloat(style.paddingLeft)), 'Back at the left');
      t.equal(Math.round(box(bar.querySelector('.actions button:last-child')).right), Math.round(box(bar).right - parseFloat(style.paddingRight)), 'actions at the right');
    },
  },
  {
    id: "long",
    name: "A long title is cut short, the buttons are not",
    async run(t) {
      const frame = document.querySelector('.frame');
      const box = (el) => el.getBoundingClientRect();
      frame.style.width = '380px';
      const bar = frame.querySelector('.bar');
      const h2 = bar.querySelector('h2');
      const before = h2.textContent;
      const widths = () => [...bar.querySelectorAll('button')].map((b) => Math.round(box(b).width));
      const natural = widths();
      h2.textContent = 'Invoice 42 for the quarterly maintenance of every lift in the north building';
      const after = widths();
      const fits = bar.scrollWidth <= 380 && box(h2).right <= box(bar.querySelector('.actions')).left + 0.5;
      const cut = h2.scrollWidth > h2.clientWidth && getComputedStyle(h2).textOverflow === 'ellipsis';
      h2.textContent = before;
      t.equal(after, natural, 'button widths');
      t.ok(fits, 'the title stays between the buttons');
      t.ok(cut, 'the title ends in an ellipsis');
    },
  },
];
