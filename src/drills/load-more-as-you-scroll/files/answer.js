export function infinite({ list, sentinel, status, loadPage, Observer = window.IntersectionObserver }) {
  let page = 1;
  let busy = false;
  let done = false;
  const retry = document.createElement('button');
  retry.type = 'button';
  retry.textContent = 'Retry';
  const load = async () => {
    if (busy || done) return;
    busy = true;
    retry.remove();
    status.textContent = 'Loading';
    try {
      const items = await loadPage(page);
      if (items.length === 0) {
        done = true;
        status.textContent = 'No more items';
        observer.disconnect();
        return;
      }
      for (const text of items) list.appendChild(document.createElement('li')).textContent = text;
      page++;
      status.textContent = '';
      // A real observer reports changes only, so ask again in case the sentinel is still in view.
      observer.unobserve(sentinel);
      observer.observe(sentinel);
    } catch {
      status.textContent = 'Could not load';
      list.after(retry);
    } finally {
      busy = false;
    }
  };
  const observer = new Observer((entries) => {
    if (entries.some((entry) => entry.isIntersecting) && retry.isConnected === false) load();
  });
  retry.addEventListener('click', () => {
    status.tabIndex = -1;
    status.focus();
    load();
  });
  observer.observe(sentinel);
}
