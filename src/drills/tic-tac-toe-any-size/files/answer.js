export function mount(root, size = 3) {
  const board = document.createElement('div');
  board.style.cssText = `display:grid;grid-template-columns:repeat(${size},2.5rem);gap:4px`;
  const status = document.createElement('p');
  status.setAttribute('role', 'status');
  const lines = new Array(2 * size + 2).fill(0);
  let player = 'X';
  let moves = 0;
  let over = false;
  status.textContent = 'X to move';
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const cell = board.appendChild(document.createElement('button'));
      cell.type = 'button';
      const where = `Row ${r + 1} column ${c + 1}`;
      cell.setAttribute('aria-label', `${where}, empty`);
      cell.addEventListener('click', () => {
        if (over || cell.textContent) return;
        cell.textContent = player;
        cell.setAttribute('aria-label', `${where}, ${player}`);
        const mine = [r, size + c];
        if (r === c) mine.push(2 * size);
        if (r + c === size - 1) mine.push(2 * size + 1);
        const step = player === 'X' ? 1 : -1;
        const won = mine.map((i) => (lines[i] += step)).some((total) => Math.abs(total) === size);
        moves++;
        over = won || moves === size * size;
        if (won) status.textContent = `${player} wins`;
        else if (over) status.textContent = 'Draw';
        else {
          player = player === 'X' ? 'O' : 'X';
          status.textContent = `${player} to move`;
        }
      });
    }
  }
  root.replaceChildren(board, status);
}
