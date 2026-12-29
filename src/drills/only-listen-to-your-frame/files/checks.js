export default [
  {
    id: 'accepts',
    name: "Acts on a good message",
    async run(t) {
      const source = {}; const got = [];
      const listen = window.answer.createReceiver({ origin: 'https://widget.example', source, onResize: (h) => got.push(h) });
      listen({ origin: 'https://widget.example', source, data: { type: 'resize', height: 320 } });
      t.equal(got, [320], 'heights set');
    },
  },
  {
    id: 'sender',
    name: "Ignores other senders",
    async run(t) {
      const source = {}; const got = [];
      const listen = window.answer.createReceiver({ origin: 'https://widget.example', source, onResize: (h) => got.push(h) });
      const data = { type: 'resize', height: 320 };
      listen({ origin: 'https://widget.example.evil.example', source, data });
      listen({ origin: 'https://widget.example', source: {}, data });
      t.equal(got, [], 'heights set');
    },
  },
  {
    id: 'data',
    name: "Ignores data it did not ask for",
    async run(t) {
      const source = {}; const got = [];
      const listen = window.answer.createReceiver({ origin: 'https://widget.example', source, onResize: (h) => got.push(h) });
      for (const data of [null, 'resize', { type: 'other', height: 5 }, { type: 'resize', height: '320' }, { type: 'resize', height: NaN }, { type: 'resize', height: Infinity }, { type: 'resize', height: -1 }, { type: 'resize', height: 99999 }]) {
        listen({ origin: 'https://widget.example', source, data });
      }
      t.equal(got, [], 'heights set');
    },
  },
];
