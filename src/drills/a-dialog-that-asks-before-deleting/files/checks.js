export default [
  {
    id: "modal",
    name: "Opens from the keyboard as a modal dialog named by its question",
    async run(t) {
      const root = document.createElement('div'); document.body.append(root);
      window.answer.mount(root, () => {});
      const opener = t.get('button', 'Delete account', root);
      t.ok(opener.tabIndex >= 0, 'Tab reaches the button');
      opener.focus();
      await t.press('Enter');
      const dialog = t.all('dialog', 'Delete account?', root)[0] ?? t.all('alertdialog', 'Delete account?', root)[0];
      if (!dialog) t.fail('A dialog named Delete account?', 'on the page', 'not found');
      t.ok(dialog.matches(':modal'), 'the rest of the page is out of reach');
    },
  },
  {
    id: "safe",
    name: "Focus starts on Cancel, the safe answer",
    async run(t) {
      const root = document.createElement('div'); document.body.append(root);
      window.answer.mount(root, () => {});
      await t.click(t.get('button', 'Delete account', root));
      const cancel = t.get('button', 'Cancel', root);
      const at = document.activeElement;
      // These checks cannot watch a dialog move focus by itself, so they read autofocus and any focus() you call.
      const elsewhere = at !== cancel && Boolean(cancel.closest('dialog')?.contains(at));
      t.ok(!elsewhere && (cancel.autofocus || at === cancel), 'focus starts on Cancel');
    },
  },
  {
    id: "answers",
    name: "Cancel only closes, Delete deletes once and closes",
    async run(t) {
      const root = document.createElement('div'); document.body.append(root);
      let deleted = 0;
      window.answer.mount(root, () => { deleted++; });
      const open = () => Boolean(root.querySelector('dialog, .dialog')?.checkVisibility());
      await t.click(t.get('button', 'Delete account', root));
      await t.click(t.get('button', 'Cancel', root));
      await t.frame();
      t.equal([open(), deleted], [false, 0], 'after Cancel: open, deletes');
      await t.click(t.get('button', 'Delete account', root));
      await t.click(t.get('button', 'Delete', root));
      await t.frame();
      t.equal([open(), deleted], [false, 1], 'after Delete: open, deletes');
    },
  },
];
