let count = 0;

const RULES = {
  email: (value) => (value.includes('@') ? '' : 'Enter your email.'),
  password: (value) => (value.length >= 8 ? '' : 'Use at least 8 characters.'),
};

export function mount(root) {
  const n = ++count;
  root.innerHTML = `
    <form novalidate>
      <label>Email <input name="email" type="email" autocomplete="email"></label>
      <span id="email-error-${n}"></span>
      <label>Password <input name="password" type="password" autocomplete="new-password"></label>
      <span id="password-error-${n}"></span>
      <button>Sign up</button>
    </form>`;
  const form = root.querySelector('form');
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    let first;
    for (const [name, rule] of Object.entries(RULES)) {
      const input = form.elements[name];
      const message = rule(input.value);
      const note = root.querySelector(`#${name}-error-${n}`);
      note.textContent = message;
      if (message) {
        input.setAttribute('aria-invalid', 'true');
        input.setAttribute('aria-describedby', note.id);
        first ??= input;
      } else {
        input.removeAttribute('aria-invalid');
        input.removeAttribute('aria-describedby');
      }
    }
    first?.focus();
  });
}
