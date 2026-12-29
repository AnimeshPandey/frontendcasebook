export const load = (code) => new Function(`${code}\nreturn createHead;`)();

const PAGE = {
  url: 'https://bela.example/order?utm_source=chat#top',
  title: 'Sourdough, ₹240',
  description: 'Order by Friday, collect on Saturday.',
  image: { path: '/img/bread.jpg', hash: 'a1b2' },
  private: false,
};
const PRIVATE = { ...PAGE, url: 'https://bela.example/order/1204', title: 'Order 1204 for Asha, 3 Lake Road', description: 'Two loaves, paid.', private: true };

const ENTITIES = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#34;': '"', '&#39;': "'" };
const decode = (s) => s.replace(/&(amp|lt|gt|quot|#34|#39);/g, (e) => ENTITIES[e]);

// Reads tags as a fetcher that runs no script would.
export function tags(html) {
  const found = {};
  const still = String(html).replace(/<script[\s\S]*?<\/script>/gi, '');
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
      return !!body((page) => tags(create(page)));
    } catch {
      return false;
    }
  },
});

export const checks = [
  check('The title is in the HTML, where no script has to run', (head) => head(PAGE)['og:title'] === PAGE.title),
  check('Quotes and brackets in a title stay inside the tag', (head) => {
    const title = 'The "big" loaf <800 g> & butter';
    return head({ ...PAGE, title })['og:title'] === title;
  }),
  check('The picture has a full address', (head) => head(PAGE)['og:image'].startsWith('https://bela.example/img/bread.jpg')),
  check('A new picture gets a new address', (head) => {
    const [before, after] = ['a1b2', 'c3d4'].map((hash) => head({ ...PAGE, image: { ...PAGE.image, hash } })['og:image']);
    return Boolean(before) && before !== after;
  }),
  check('The address of the page drops the tracking', (head) => head(PAGE)['og:url'] === 'https://bela.example/order'),
  check('A private page says nothing private, and not only "Sign in"', (head) => {
    const found = head(PRIVATE);
    const said = Object.values(found).join(' ');
    return Boolean(found['og:title']) && !/^sign in$/i.test(found['og:title']) && !/Asha|Lake|bread\.jpg/.test(said);
  }),
];
