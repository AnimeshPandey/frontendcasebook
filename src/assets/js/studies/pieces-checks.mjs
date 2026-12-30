export const load = (code) => new Function(`${code}\nreturn createPage;`)();

const ITEM = { name: 'Stovetop kettle' };

const world = (set = {}) => {
  const w = { log: [], sent: [], item: ITEM, reviews: async () => ['Boils fast'], ...set };
  w.env = {
    send: (piece) => {
      w.log.push('send');
      w.sent.push(String(piece));
    },
    status: (code) => w.log.push(code),
    findItem: async () => w.item,
    findReviews: () => w.reviews(),
  };
  return w;
};

// A promise that may never settle must not hang the run.
const soon = (p) => Promise.race([p, new Promise((r) => setTimeout(r, 50, 'still waiting'))]);
const tag = (html, name, ...attributes) => (html.match(new RegExp(`<${name}\\b[^>]*>`, 'gi')) || []).some((found) => attributes.every((a) => found.toLowerCase().includes(a)));

const check = (name, body) => ({
  name,
  async passes(createPage) {
    try {
      return await body((set) => {
        const w = world(set);
        return { w, render: createPage(w.env) };
      });
    } catch {
      return false;
    }
  },
});

export const checks = [
  check('The page leaves before the reviews arrive', async (open) => {
    let arrive;
    const { w, render } = open({ reviews: () => new Promise((r) => (arrive = r)) });
    const done = render('k1');
    await soon(new Promise((r) => setTimeout(r, 10)));
    const early = w.sent.length;
    arrive(['Boils fast']);
    await soon(done);
    return early >= 1 && w.sent[0].includes(ITEM.name) && w.sent.slice(early).join('').includes('Boils fast');
  }),
  check('A missing item is 404, set before anything is sent', async (open) => {
    const { w, render } = open({ item: null });
    await soon(render('k9'));
    return w.log.join() === '404,send';
  }),
  check('A found item is 200, set once, before the first piece', async (open) => {
    const { w, render } = open();
    await soon(render('k1'));
    return w.log[0] === 200 && w.log.slice(1).every((entry) => entry === 'send');
  }),
  check('The first piece works without a script and keeps room for reviews', async (open) => {
    const { w, render } = open();
    await soon(render('k1'));
    const first = w.sent[0].replace(/'/g, '"');
    const form = (first.match(/<form\b[^>]*>[\s\S]*?<\/form>/gi) || []).find((f) => tag(f, 'form', 'method="post"', 'action="/cart"')) || '';
    const submits = (form.match(/<(button\b[^>]*|input\b[^>]*type="submit"[^>]*)>/gi) || []).some((b) => !/type="(button|reset)"/i.test(b));
    return submits && tag(form, 'input', 'name="item"', 'value="k1"') && tag(first, 'section', 'id="reviews"');
  }),
  check('Reviews that fail still finish the page, with a way to try again', async (open) => {
    const { w, render } = open({ reviews: async () => { throw new Error('down'); } });
    const result = await soon(render('k1'));
    const filled = w.sent.find((piece) => /data-fill=.reviews/.test(piece)) || '';
    return result !== 'still waiting' && tag(filled, 'a', 'href=');
  }),
  check('The name, the id and the reviews are shown as text, not markup', async (open) => {
    const { w, render } = open({ item: { name: '<b>Kettle</b>' }, reviews: async () => ['<img src=x> <img src=y onerror=alert(1)>'] });
    await soon(render('k"1'));
    const page = w.sent.join('');
    return /&(lt|#60|#x3c);img/i.test(page) && !/<\/?(img|b)\b/i.test(page) && !page.includes('k"1');
  }),
];
