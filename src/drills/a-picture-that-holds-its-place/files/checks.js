export default [
  {
    id: "shape",
    name: "Sixteen by nine at any width",
    async run(t) {
      const frame = document.querySelector('.frame');
      const box = (el) => el.getBoundingClientRect();
      const img = frame.querySelector('img');
      await img.decode();
      frame.style.width = '320px';
      t.equal(Math.round(box(img).height), 180, 'height at 320px');
      frame.style.width = '640px';
      t.equal(Math.round(box(img).height), 360, 'height at 640px');
    },
  },
  {
    id: "crop",
    name: "Cropped, not stretched",
    async run(t) {
      const frame = document.querySelector('.frame');
      t.equal(getComputedStyle(frame.querySelector('img')).objectFit, 'cover', 'object-fit');
    },
  },
  {
    id: "gap",
    name: "No strip of space under the picture",
    async run(t) {
      const frame = document.querySelector('.frame');
      const box = (el) => el.getBoundingClientRect();
      const img = frame.querySelector('img');
      await img.decode();
      frame.style.width = '320px';
      t.equal(Math.round(box(frame.querySelector('figcaption')).top - box(img).bottom), 0, 'space between picture and caption');
    },
  },
];
