export default [
  {
    id: 'keeps',
    name: "Keeps an address on your site",
    async run(t) {
      const { safeNext } = window.answer;
      const origin = 'https://app.example';
      t.equal(safeNext('/settings?tab=billing#card', origin), '/settings?tab=billing#card', 'a path');
      t.equal(safeNext('https://app.example/inbox', origin), '/inbox', 'a full address on this site');
      t.equal([safeNext(null, origin), safeNext('', origin)], ['/', '/'], 'nothing given');
    },
  },
  {
    id: 'other-sites',
    name: "Refuses other sites in every spelling",
    async run(t) {
      const { safeNext } = window.answer;
      const origin = 'https://app.example';
      for (const next of ['https://evil.example/', '//evil.example/x', '/\\evil.example', 'https://app.example.evil.example/x', 'javascript:alert(1)']) {
        t.equal(safeNext(next, origin), '/', JSON.stringify(next));
      }
    },
  },
  {
    id: 'two-slashes',
    name: "Never returns a path that names another host",
    async run(t) {
      const { safeNext } = window.answer;
      t.equal(safeNext('https://app.example//evil.example', 'https://app.example'), '/', 'two slashes after your own host');
    },
  },
];
