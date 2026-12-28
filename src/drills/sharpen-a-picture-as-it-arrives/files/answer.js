export function progressive(img, fullSrc, Loader = Image) {
  let done = false;
  img.classList.add('loading');
  const loader = new Loader();
  loader.onload = () => {
    if (done) return;
    done = true;
    img.src = fullSrc;
    img.classList.remove('loading');
  };
  loader.onerror = () => {
    if (done) return;
    done = true;
    img.classList.replace('loading', 'failed');
  };
  loader.src = fullSrc;
  return () => {
    done = true;
    img.classList.remove('loading');
  };
}
