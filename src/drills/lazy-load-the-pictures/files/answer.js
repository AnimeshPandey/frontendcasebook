export function lazy(root, Observer = window.IntersectionObserver) {
  const images = [...root.querySelectorAll('img[data-src]')];
  const load = (img) => {
    img.src = img.dataset.src;
    img.removeAttribute('data-src');
  };
  if (!Observer) {
    images.forEach(load);
    return () => {};
  }
  const observer = new Observer((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      observer.unobserve(entry.target);
      load(entry.target);
    }
  }, { rootMargin: '200px' });
  images.forEach((img) => observer.observe(img));
  return () => observer.disconnect();
}
