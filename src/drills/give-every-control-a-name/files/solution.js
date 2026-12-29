export function mount(root) {
  root.innerHTML = `
    <form>
      <input type="text" placeholder="Search orders">
      <button>🔍</button>
    </form>
    <p>Paid <button type="button">×</button></p>`;
  root.querySelector('form').addEventListener('submit', (event) => event.preventDefault());
}
