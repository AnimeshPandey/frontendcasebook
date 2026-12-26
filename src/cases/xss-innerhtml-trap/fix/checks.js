const set = (t, value) => {
  const box = t.get('textbox', 'Display name');
  box.value = value;
  box.dispatchEvent(new Event('input', { bubbles: true }));
};
const preview = () => document.querySelector('output');

export default [
  {
    id: 'shows',
    name: 'A name shows in bold, with “member” after it',
    async run(t) {
      set(t, 'Asha');
      await t.tick(100);
      t.equal(t.text(preview()), 'Asha member', 'the preview');
      t.equal(preview().querySelector('strong')?.textContent, 'Asha', 'the part in bold');
    },
  },
  {
    id: 'markup',
    name: 'A name with tags and & shows exactly as typed',
    async run(t) {
      set(t, 'Tom & <Jerry>');
      await t.tick(100);
      t.equal(t.text(preview()), 'Tom & <Jerry> member', 'the preview');
    },
  },
  {
    id: 'no-elements',
    name: 'A name never becomes an element',
    async run(t) {
      set(t, '<img alt="x">');
      await t.tick(100);
      t.equal(preview().querySelectorAll('img').length, 0, 'images built from the name');
    },
  },
];
