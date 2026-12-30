const marks = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
const escape = (text) => String(text).replace(/[&<>"]/g, (c) => marks[c]);

function createPage({ send, status, findItem, findReviews }) {
  return async function render(id) {
    const item = await findItem(id);
    if (!item) {
      status(404);
      send('<h1>Not found</h1>');
      return;
    }
    status(200);
    send(`<h1>${escape(item.name)}</h1>
<form method="post" action="/cart">
  <input type="hidden" name="item" value="${escape(id)}">
  <button>Add to basket</button>
</form>
<section id="reviews">Loading reviews…</section>`);
    try {
      const reviews = await findReviews(id);
      send(`<template data-fill="reviews"><ul>${reviews.map((r) => `<li>${escape(r)}</li>`).join('')}</ul></template>`);
    } catch {
      send('<template data-fill="reviews">Reviews did not load. <a href="">Try again</a></template>');
    }
  };
}
