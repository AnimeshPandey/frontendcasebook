export const PHOTOS = ['loaf', 'bun'];
export const PRICES = ['₹200', '₹240'];

const fresh = (keep = {}) => ({
  render: false, rename: false, safe: false, ...keep,
  price: 0, photo: 0, locked: false, cache: null, sent: [], log: [],
});

function say(s, text, kind = 'note') {
  s.log.push({ text, kind });
}

// Without `rename`, a new photo keeps its old address.
const address = (s) => (s.rename ? `bread-${PHOTOS[s.photo]}.jpg` : 'bread.jpg');

// What a fetcher that runs no script reads from the HTML.
export function read(s) {
  // With no preview tags it falls back to the app shell's <title>.
  if (!s.render) return { title: "Bela's", image: null, bare: true };
  if (s.locked) return s.safe ? { title: 'A private order', image: null } : { title: 'Sign in', image: null };
  return { title: `Sourdough, ${PRICES[s.price]}`, image: address(s) };
}

export const latest = (s) => s.sent.at(-1) ?? null;

export function wrong(s) {
  const m = latest(s);
  if (!m) return false;
  if (s.locked) return m.title !== 'A private order';
  return m.title !== `Sourdough, ${PRICES[s.price]}` || m.photo !== PHOTOS[s.photo];
}

export const summary = (s) => {
  const m = latest(s);
  return { title: m?.title ?? 'none', photo: m?.photo ?? 'none', right: !!m && !wrong(s) };
};

function share(s) {
  if (s.cache) say(s, 'The preview service already had this address, and did not ask again');
  else {
    const page = read(s);
    s.cache = { ...page, photo: page.image ? PHOTOS[s.photo] : null };
    say(s, page.bare ? 'The preview service found no preview tags, only the page title' : `The preview service read “${page.title}”`, page.bare ? 'bad' : 'note');
  }
  // Pictures are cached by their own address, apart from the page.
  const { title, image } = s.cache;
  const kept = image ? s.images?.[image] : null;
  const photo = image ? (kept ?? PHOTOS[s.photo]) : null;
  if (kept && kept !== PHOTOS[s.photo]) say(s, `The picture at ${image} was already kept, so it was not fetched again`);
  if (image) s.images = { ...s.images, [image]: photo };
  s.sent.push({ title, image, photo });
  if (wrong(s)) say(s, `The chat shows “${title}”${photo && photo !== PHOTOS[s.photo] ? ` with the ${photo} photo` : ''}`, 'bad');
  else say(s, 'The chat shows the page as it is', 'ok');
}

export function apply(state, action) {
  const [verb, arg] = action.split(':');
  if (verb === 'reset') return fresh();
  const { render, rename, safe } = state;
  if (verb === 'restart') return fresh({ render, rename, safe });
  const s = structuredClone(state);
  if (verb in { render, rename, safe }) {
    s[verb] = arg === 'on';
    s.cache = null;
    s.images = {};
    return s;
  }
  if (verb === 'share') share(s);
  else if (verb === 'price') { s.price = 1; say(s, `Bela changed the price to ${PRICES[1]}`); }
  else if (verb === 'photo') { s.photo = 1; say(s, 'Bela swapped the loaf photo for a bun'); }
  else if (verb === 'lock') { s.locked = true; s.cache = null; say(s, 'Bela shares a link to one person’s order, which needs sign-in'); }
  else if (verb === 'later') { s.cache = null; say(s, 'Half an hour passed, and the service forgot the page'); }
  return s;
}

export const run = (actions) => actions.reduce(apply, fresh());
