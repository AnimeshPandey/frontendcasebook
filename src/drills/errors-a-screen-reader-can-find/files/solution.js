export function mount(root) {
  root.innerHTML = `
    <form novalidate>
      <label>Email <input name="email" type="email" autocomplete="email"></label>
      <span class="error"></span>
      <label>Password <input name="password" type="password" autocomplete="new-password"></label>
      <span class="error"></span>
      <button>Sign up</button>
    </form>`;
  const form = root.querySelector('form');
  const [emailError, passwordError] = form.querySelectorAll('.error');
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    emailError.textContent = form.email.value.includes('@') ? '' : 'Enter your email.';
    passwordError.textContent = form.password.value.length >= 8 ? '' : 'Use at least 8 characters.';
  });
}
