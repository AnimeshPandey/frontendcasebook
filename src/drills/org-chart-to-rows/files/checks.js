export default [
  {
    id: 'rows',
    name: "One row each, with the path from the top",
    async run(t) {
      const { toRows } = window.answer;
      const org = { name: 'Asha', salary: 5, reports: [{ name: 'Ben', salary: 3, reports: [{ name: 'Chi', salary: 2, reports: [] }] }] };
      t.equal(toRows(org).map((r) => [r.name, r.managers.join('>')]), [['Asha', ''], ['Ben', 'Asha'], ['Chi', 'Asha>Ben']], 'names and paths');
    },
  },
  {
    id: 'cost',
    name: "Adds up a team",
    async run(t) {
      const { teamCost } = window.answer;
      const org = { name: 'Asha', salary: 5, reports: [{ name: 'Ben', salary: 3, reports: [{ name: 'Chi', salary: 2, reports: [] }] }, { name: 'Dev', salary: 4, reports: [] }] };
      t.equal([teamCost(org, 'Ben'), teamCost(org, 'Asha'), teamCost(org, 'Zed')], [5, 14, 0], 'the costs');
    },
  },
];
