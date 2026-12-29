export function mount(root) {
  root.innerHTML = `
    <form>
      <label>Search orders <input type="text"></label>
      <button><span aria-hidden="true">🔍</span><span class="visually-hidden">Search</span></button>
    </form>
    <p>Paid <button type="button" aria-label="Remove filter: Paid">×</button></p>
    <style>.visually-hidden{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}</style>`;
  root.querySelector('form').addEventListener('submit', (event) => event.preventDefault());
}
