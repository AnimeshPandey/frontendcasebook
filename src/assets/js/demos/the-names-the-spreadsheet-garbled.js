import { wireToggleDemo } from './_demo-utils.js';

const CSV = 'name,city\nJosé,São Paulo\nZoë,Köln';

// A stand-in for a program that opens the file directly. With a byte order
// mark it knows the file is UTF-8. Without one it assumes an older code page.
export function openLikeAnOldReader(bytes) {
  const marked = bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf;
  return new TextDecoder(marked ? 'utf-8' : 'windows-1252').decode(bytes);
}

export function initDemo(root) {
  const draw = (vp, mark) => {
    const bytes = new TextEncoder().encode((mark ? '\uFEFF' : '') + CSV);
    const text = openLikeAnOldReader(bytes);
    const readable = text === CSV;
    const start = [...bytes.slice(0, 3)].map((byte) => byte.toString(16).padStart(2, '0')).join(' ');
    vp.innerHTML = `<pre class="dk-border dk-p-8-10 dk-fs-13 dk-m-0"></pre>
      <p class="dk-mt-8 dk-fs-13 dk-lh-15" role="status">First bytes: <code>${start}</code>. The names are <strong class="${readable ? 'dk-ok' : 'dk-bad'}">${readable ? 'readable' : 'garbled'}</strong>.</p>`;
    vp.querySelector('pre').textContent = text;
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, false),
    renderFixed: (vp) => draw(vp, true),
  });
}
