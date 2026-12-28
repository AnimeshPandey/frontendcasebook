export default [
  {
    id: 'drops',
    name: "Drops any match",
    async run(t) {
      const { allowed } = window.answer;
      const rows = [{ id: 1, state: 'ok' }, { id: 2, state: 'spam' }, { id: 3, state: 'ok', by: 'bot' }];
      t.equal(allowed(rows, [['state', 'spam'], ['by', 'bot']]).map((r) => r.id), [1], 'ids');
      t.equal(allowed(rows, []).length, 3, 'no bans');
    },
  },
  {
    id: 'strict',
    name: "Matches by type and by own property",
    async run(t) {
      const { allowed } = window.answer;
      t.equal(allowed([{ n: 1 }, { n: '1' }], [['n', 1]]).map((r) => typeof r.n), ['string'], 'types');
      t.equal(allowed([{}], [['state', undefined], ['constructor', Object]]).length, 1, 'missing and inherited');
    },
  },
];
