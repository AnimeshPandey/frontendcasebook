export default [
  {
    id: "label",
    name: "The label column is as wide as the longest label",
    async run(t) {
      const frame = document.querySelector('.frame');
      const box = (el) => el.getBoundingClientRect();
      frame.style.width = '500px';
      const text = (el) => { const r = document.createRange(); r.selectNodeContents(el); return r.getBoundingClientRect().width; };
      const labels = [...frame.querySelectorAll('label')];
      const widest = Math.max(...labels.map(text));
      const column = box(frame.querySelector('input')).left - box(frame.querySelector('.fields')).left;
      t.ok(column >= widest - 1 && column <= widest + 24, 'the fields start just after the widest label');
    },
  },
  {
    id: "inputs",
    name: "The fields take the rest and line up",
    async run(t) {
      const frame = document.querySelector('.frame');
      const box = (el) => el.getBoundingClientRect();
      frame.style.width = '500px';
      const inputs = [...frame.querySelectorAll('input')];
      t.equal(inputs.map((i) => Math.round(box(i).right)), inputs.map(() => Math.round(box(frame).right)), 'right edges');
      t.equal(inputs.map((i) => Math.round(box(i).left)), inputs.map(() => Math.round(box(inputs[0]).left)), 'left edges');
    },
  },
  {
    id: "grows",
    name: "A longer label widens the column",
    async run(t) {
      const frame = document.querySelector('.frame');
      const box = (el) => el.getBoundingClientRect();
      frame.style.width = '500px';
      const label = frame.querySelector('label');
      const before = label.textContent;
      const start = box(frame.querySelector('input')).left;
      label.textContent = 'Name as printed on the card';
      const after = box(frame.querySelector('input')).left;
      const oneLine = box(label).height < 30;
      label.textContent = before;
      t.ok(after > start + 20, 'the fields move along');
      t.ok(oneLine, 'the longer label stays on one line');
    },
  },
  {
    id: "narrow",
    name: "Nothing spills out at 240px",
    async run(t) {
      const frame = document.querySelector('.frame');
      const box = (el) => el.getBoundingClientRect();
      frame.style.width = '240px';
      const form = frame.querySelector('form');
      t.ok(form.scrollWidth <= 240, 'no sideways scroll');
      t.ok([...form.querySelectorAll('input')].every((i) => box(i).right <= box(frame).right + 1), 'fields end inside the frame');
    },
  },
];
