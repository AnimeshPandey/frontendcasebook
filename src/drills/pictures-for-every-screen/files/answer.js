export function picture({ name, widths, width, height, alt, sizes }) {
  const sorted = [...widths].sort((a, b) => a - b);
  const set = (type) => sorted.map((w) => `${name}-${w}.${type} ${w}w`).join(', ');
  const el = document.createElement('picture');
  const source = el.appendChild(document.createElement('source'));
  source.type = 'image/avif';
  source.sizes = sizes;
  source.srcset = set('avif');
  const img = document.createElement('img');
  Object.assign(img, { alt, width, height, loading: 'lazy', decoding: 'async', sizes });
  img.srcset = set('jpg');
  img.src = `${name}-${sorted.at(-1)}.jpg`;
  el.append(img);
  return el;
}
