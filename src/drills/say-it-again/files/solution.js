export function createAnnouncer(root) {
  const region = root.appendChild(document.createElement('p'));
  region.setAttribute('role', 'status');
  return (message) => {
    region.textContent = message;
  };
}
