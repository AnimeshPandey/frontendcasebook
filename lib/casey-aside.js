const ASIDES = { tldr: ['nod', 'In short'], tip: ['point', "Casey's tip"], gotcha: ['oops', 'Gotcha'], staff: ['focus', 'Staff note'] };

function caseyAside(md, content, kind = 'tip') {
  if (!ASIDES[kind]) throw new Error(`{% casey "${kind}" %}: use tldr, tip, gotcha or staff`);
  const [face, label] = ASIDES[kind];
  // One line keeps it a single HTML block; the final newline ends it after trimBlocks.
  const body = md.render(content.trim()).trim().replace(/\n/g, '&#10;');
  return `<aside class="casey-aside casey-aside--${kind}"><img class="casey-reaction-chip__img" src="/assets/casey/brand/reactions/${face}.png" width="48" height="48" alt="" loading="lazy" decoding="async"><div class="casey-aside__body"><p class="casey-aside__label">${label}</p>${body}</div></aside>\n`;
}

module.exports = { caseyAside };
