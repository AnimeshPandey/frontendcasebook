export default [
  {
    id: 'allows',
    name: "Allows web and mail links",
    async run(t) {
      const { safeHref } = window.answer;
      const base = 'https://app.example';
      t.equal(safeHref('https://example.com/a?b=1', base), 'https://example.com/a?b=1', 'a full address');
      t.equal(safeHref('/help', base), 'https://app.example/help', 'a relative address');
      t.equal(safeHref('mailto:ana@example.com', base), 'mailto:ana@example.com', 'a mail address');
    },
  },
  {
    id: 'refuses',
    name: "Refuses code however it is written",
    async run(t) {
      const { safeHref } = window.answer;
      const base = 'https://app.example';
      for (const value of ['javascript:alert(1)', ' JavaScript:alert(1)', 'java\tscript:alert(1)', 'data:text/html,<script>alert(1)</script>', 'vbscript:msgbox(1)', 'file:///etc/passwd']) {
        t.equal(safeHref(value, base), null, JSON.stringify(value));
      }
    },
  },
  {
    id: 'invalid',
    name: "Refuses what is not an address",
    async run(t) {
      const { safeHref } = window.answer;
      t.equal(safeHref('http://[', 'https://app.example'), null, 'a broken address');
    },
  },
];
