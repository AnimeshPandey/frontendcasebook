// The pages that record.mjs loads. Each pair differs only in the repair.
const html = (head, body) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>trace</title>${head}</head><body>${body}</body></html>`;
const done = `requestAnimationFrame(() => setTimeout(() => { document.body.dataset.done = 'yes'; }));`;

// 1. A click that does all its work before the browser can paint.
const report = (handler) => ({
  html: html('', `<button>Build report</button><p id="out">Nothing yet.</p><script>
    const out = document.getElementById('out');
    function part(n) { let t = 0; for (let i = 0; i < 2e6; i++) t += Math.sqrt(i + n); return t; }
    document.querySelector('button').addEventListener('click', ${handler});
  </script>`),
});

// 2. Three hundred boxes sized one at a time, or after one read.
const boxes = (loop) => ({
  html: html(
    '<style>#list div{height:6px;margin:1px 0;background:#789}</style>',
    `<button>Fit the bars</button><div id="list"></div><script>
    const list = document.getElementById('list');
    list.innerHTML = '<div></div>'.repeat(600);
    document.querySelector('button').addEventListener('click', () => {
      const bars = list.children;
      ${loop}
      ${done}
    });
  </script>`,
  ),
});

// 3. The main picture, named in the HTML or set by a script that arrives later.
const picture = (body, script) => ({
  html: html('<style>img{width:100%;height:auto}</style>', `<h1>Spring sale</h1>${body}<script src="app.js" defer></script>`),
  files: {
    'app.js': { type: 'text/javascript', delay: 700, body: `${script}\nconst img = document.querySelector('img'); (img.complete ? Promise.resolve() : new Promise((r) => { img.onload = r; })).then(() => { ${done} });` },
    'hero.png': { type: 'image/png', delay: 500, body: 'picture' },
  },
});

// 4. Text that stays invisible while its font travels, or shows in a fallback first.
const words = (display) => ({
  html: html(
    `<style>@font-face{font-family:Poster;src:url(poster.ttf);font-display:${display}}body{font-family:Poster,sans-serif}</style>`,
    `<h1>Opening hours</h1><p>Monday to Friday, nine to five. Saturday, ten to two.</p><script>document.fonts.ready.then(() => { ${done} });</script>`,
  ),
  files: { 'poster.ttf': { type: 'font/ttf', delay: 1500, body: 'font' } },
});

// 5. Three requests that do not depend on each other, asked one after another or together.
const data = { type: 'application/json', delay: 400, body: '{"ok":true}' };
const account = (script) => ({
  html: html('', `<p id="out">Loading.</p><script type="module">
    const get = (url) => fetch(url).then((r) => r.json());
    ${script}
    document.getElementById('out').textContent = 'Ready.';
    ${done}
  </script>`),
  files: { profile: data, orders: data, messages: data },
});

export const scenarios = [
  {
    slug: 'the-button-that-answered-late',
    click: 'button',
    broken: report(`() => {
      let total = 0;
      for (let n = 0; n < 40; n++) total += part(n);
      out.textContent = 'Done: ' + Math.round(total);
      ${done}
    }`),
    fixed: report(`async () => {
      out.textContent = 'Working.';
      let total = 0;
      for (let n = 0; n < 40; n++) {
        await new Promise((resolve) => setTimeout(resolve));
        total += part(n);
      }
      out.textContent = 'Done: ' + Math.round(total);
      ${done}
    }`),
  },
  {
    slug: 'the-bars-that-measured-each-other',
    click: 'button',
    broken: boxes(`for (const bar of bars) bar.style.width = (list.offsetWidth * 0.6) + 'px';`),
    fixed: boxes(`const width = list.offsetWidth * 0.6;\n      for (const bar of bars) bar.style.width = width + 'px';`),
  },
  {
    slug: 'the-picture-nobody-asked-for',
    broken: picture('<img alt="Sale" width="1200" height="630">', `document.querySelector('img').src = 'hero.png';`),
    fixed: picture('<img src="hero.png" alt="Sale" width="1200" height="630" fetchpriority="high">', ''),
  },
  { slug: 'the-page-that-stayed-blank', broken: words('block'), fixed: words('swap') },
  {
    slug: 'the-account-page-in-single-file',
    broken: account(`await get('profile');\n    await get('orders');\n    await get('messages');`),
    fixed: account(`await Promise.all([get('profile'), get('orders'), get('messages')]);`),
  },
];
