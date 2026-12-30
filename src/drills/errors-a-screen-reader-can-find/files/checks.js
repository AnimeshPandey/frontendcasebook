export default [
  {
    id: "tied",
    name: "Each wrong field is marked and points at its message",
    async run(t) {
      const root = document.createElement('div'); document.body.append(root);
      window.answer.mount(root);
      const read = (name, message) => {
        const input = root.querySelector(`[name=${name}]`);
        const mark = input.getAttribute('aria-invalid');
        const ids = (input.getAttribute('aria-describedby') ?? '').split(/\s+/).filter(Boolean);
        const said = ids.map((id) => root.querySelector(`[id="${id}"]`)).filter((el) => el?.checkVisibility()).map((el) => t.text(el)).join(' ');
        return [mark !== null && mark !== 'false' && mark !== '', said.includes(message)];
      };
      const shows = (message) => [...root.querySelectorAll('*')].some((el) => !el.childElementCount && t.text(el).includes(message) && el.checkVisibility());
      await t.click(t.get('button', 'Sign up', root));
      t.equal(read('email', 'Enter your email.'), [true, true], 'email: marked invalid, described by its message');
      t.equal(read('password', 'Use at least 8 characters.'), [true, true], 'password: marked invalid, described by its message');
    },
  },
  {
    id: "unique",
    name: "Two forms on one page do not share an id",
    async run(t) {
      const root = document.createElement('div'); document.body.append(root);
      window.answer.mount(root);
      const other = document.createElement('div');
      document.body.append(other);
      window.answer.mount(other);
      const ids = [...document.querySelectorAll('[id]')].map((el) => el.id);
      t.equal(ids.filter((id, i) => ids.indexOf(id) !== i), [], 'ids used twice');
    },
  },
  {
    id: "focus",
    name: "Focus goes to the first wrong field",
    async run(t) {
      const root = document.createElement('div'); document.body.append(root);
      window.answer.mount(root);
      await t.click(t.get('button', 'Sign up', root));
      t.equal(document.activeElement?.getAttribute('name'), 'email', 'focus with both wrong');
      await t.type(root.querySelector('[name=email]'), 'a@b.co');
      await t.click(t.get('button', 'Sign up', root));
      t.equal(document.activeElement?.getAttribute('name'), 'password', 'focus with the password wrong');
    },
  },
  {
    id: "cleared",
    name: "A fixed field loses the mark and the message",
    async run(t) {
      const root = document.createElement('div'); document.body.append(root);
      window.answer.mount(root);
      const read = (name, message) => {
        const input = root.querySelector(`[name=${name}]`);
        const mark = input.getAttribute('aria-invalid');
        const ids = (input.getAttribute('aria-describedby') ?? '').split(/\s+/).filter(Boolean);
        const said = ids.map((id) => root.querySelector(`[id="${id}"]`)).filter((el) => el?.checkVisibility()).map((el) => t.text(el)).join(' ');
        return [mark !== null && mark !== 'false' && mark !== '', said.includes(message)];
      };
      const shows = (message) => [...root.querySelectorAll('*')].some((el) => !el.childElementCount && t.text(el).includes(message) && el.checkVisibility());
      await t.click(t.get('button', 'Sign up', root));
      await t.type(root.querySelector('[name=email]'), 'a@b.co');
      await t.click(t.get('button', 'Sign up', root));
      t.equal([...read('email', 'Enter your email.'), shows('Enter your email.')], [false, false, false], 'email: marked, described by the message, message on screen');
    },
  },
  {
    id: "valid",
    name: "A form filled in correctly shows no errors",
    async run(t) {
      const root = document.createElement('div'); document.body.append(root);
      window.answer.mount(root);
      const read = (name, message) => {
        const input = root.querySelector(`[name=${name}]`);
        const mark = input.getAttribute('aria-invalid');
        const ids = (input.getAttribute('aria-describedby') ?? '').split(/\s+/).filter(Boolean);
        const said = ids.map((id) => root.querySelector(`[id="${id}"]`)).filter((el) => el?.checkVisibility()).map((el) => t.text(el)).join(' ');
        return [mark !== null && mark !== 'false' && mark !== '', said.includes(message)];
      };
      const shows = (message) => [...root.querySelectorAll('*')].some((el) => !el.childElementCount && t.text(el).includes(message) && el.checkVisibility());
      await t.type(root.querySelector('[name=email]'), 'a@b.co');
      await t.type(root.querySelector('[name=password]'), 'long enough');
      await t.click(t.get('button', 'Sign up', root));
      t.equal([read('email', 'Enter your email.'), read('password', 'Use at least 8 characters.')], [[false, false], [false, false]], 'marks and descriptions');
      t.equal([shows('Enter your email.'), shows('Use at least 8 characters.')], [false, false], 'messages on screen');
    },
  },
];
