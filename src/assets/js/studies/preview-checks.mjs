export const load = (code) => new Function(`${code}\nreturn createHead;`)();

const PAGE = {
  url: 'https://bela.example/order?item=sourdough&utm_source=chat#top',
  title: 'Sourdough, ₹240',
  description: 'Order by Friday, collect on Saturday.',
  image: { path: '/img/bread.jpg', hash: 'a1b2' },
  private: false,
};
const PRIVATE = { ...PAGE, url: 'https://bela.example/order/1204', title: 'Order 1204 for Asha, 3 Lake Road', description: 'Two loaves, paid.', private: true };

const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const decode = (s) => s.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (e, n) => (n[0] !== '#' ? NAMED[n.toLowerCase()] : String.fromCodePoint(Number(n[1].toLowerCase() === 'x' ? '0' + n.slice(1) : n.slice(1)))));

// Reads tags as a fetcher that runs no script would.
export function tags(html) {
  const found = {};
  const still = String(html).replace(/<!--[\s\S]*?-->|<script[\s\S]*?<\/script>/gi, '');
  for (const [tag] of still.matchAll(/<meta\b(?:"[^"]*"|'[^']*'|[^>"'])*>/gi)) {
    const attrs = Object.fromEntries([...tag.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)].map((m) => [m[1].toLowerCase(), decode(m[2] ?? m[3])]));
    if (attrs.property) found[attrs.property] = attrs.content;
  }
  return found;
}

const check = (name, body) => ({
  name,
  async passes(create) {
    try {
      return !!body((page) => tags(create(page)), create);
    } catch {
      return false;
    }
  },
});

export const checks = [
  check('The title is in the HTML, where no script has to run', (head) => head(PAGE)['og:title'] === PAGE.title),
  check('Quotes and brackets in a title stay inside the tag', (head, create) => {
    const title = 'Bela\'s "big" loaf <800 g> &amp; </title><script>';
    const page = { ...PAGE, title, description: title };
    const found = head(page);
    return found['og:title'] === title && (found['og:description'] ?? title) === title && !create(page).includes('</title><script');
  }),
  check('The picture has a full address', (head) => /^https:\/\/bela\.example\/img\/(?:[^?#]*\/)?bread(?:[.-][^/?#]*)?\.jpg/.test(head(PAGE)['og:image'])),
  check('A new picture gets a new address', (head) => {
    const [before, after] = ['a1b2', 'c3d4'].map((hash) => head({ ...PAGE, image: { ...PAGE.image, hash } })['og:image']);
    const again = head({ ...PAGE, image: { ...PAGE.image, hash: 'a1b2' } })['og:image'];
    return Boolean(before) && before !== after && before === again;
  }),
  check('The page address drops the tracking and keeps the item', (head) => head(PAGE)['og:url'] === 'https://bela.example/order?item=sourdough'),
  check('A private page says nothing private, and not only "Sign in"', (head, create) => {
    const found = head(PRIVATE);
    return Boolean(found['og:title']) && !/^sign in$/i.test(found['og:title']) && !/Asha|Lake|Two loaves|Order 1204|\/img\//.test(create(PRIVATE));
  }),
];
