export default [
  {
    id: "once",
    name: "A second press while saving does nothing",
    async run(t) {
      const root = document.createElement('div'); document.body.append(root);
      let calls = 0;
      window.answer.mount(root, () => { calls++; return new Promise(() => {}); });
      const button = t.get('button', 'Save', root);
      await t.click(button);
      await t.click(button);
      t.equal(calls, 1, 'saves started');
    },
  },
  {
    id: "stays",
    name: "The button keeps focus and says it is unavailable",
    async run(t) {
      const root = document.createElement('div'); document.body.append(root);
      window.answer.mount(root, () => new Promise(() => {}));
      const button = t.get('button', 'Save', root);
      button.focus();
      await t.press('Enter');
      t.equal([document.activeElement === button, button.disabled, button.getAttribute('aria-disabled')], [true, false, 'true'], 'still focused, the disabled property, aria-disabled');
    },
  },
  {
    id: "says",
    name: "Says Saving, then Saved, and works again",
    async run(t) {
      const root = document.createElement('div'); document.body.append(root);
      let finish;
      let calls = 0;
      window.answer.mount(root, () => { calls++; return new Promise((done) => { finish = done; }); });
      const status = t.get('status', undefined, root);
      const button = t.get('button', 'Save', root);
      await t.click(button);
      t.equal(t.text(status), 'Saving', 'while it runs');
      finish();
      await t.tick(0);
      t.equal([t.text(status), button.getAttribute('aria-disabled') === 'true'], ['Saved', false], 'status afterwards, and marked unavailable');
      await t.click(button);
      t.equal(calls, 2, 'saves started after pressing again');
    },
  },
  {
    id: "fails",
    name: "A failed save says so, and can be tried again",
    async run(t) {
      const root = document.createElement('div'); document.body.append(root);
      let calls = 0;
      window.answer.mount(root, () => { calls++; return Promise.reject(new Error('offline')); });
      const button = t.get('button', 'Save', root);
      await t.click(button);
      await t.tick(0);
      t.equal(t.text(t.get('status', undefined, root)), 'Not saved. Try again.', 'the message');
      t.equal(button.getAttribute('aria-disabled') === 'true', false, 'marked unavailable');
      await t.click(button);
      t.equal(calls, 2, 'saves started after trying again');
    },
  },
];
