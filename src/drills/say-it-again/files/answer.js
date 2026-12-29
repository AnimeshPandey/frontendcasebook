export function createAnnouncer(root) {
  const region = root.appendChild(document.createElement('p'));
  region.setAttribute('role', 'status');
  let waiting;
  return (message) => {
    region.textContent = '';
    clearTimeout(waiting);
    // Emptied now and filled later, so the text really changes.
    waiting = setTimeout(() => {
      region.textContent = message;
    }, 100);
  };
}
