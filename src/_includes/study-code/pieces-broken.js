function createPage({ send, status, findItem, findReviews }) {
  return async function render(id) {
    const item = await findItem(id);
    const reviews = await findReviews(id);
    status(200);
    send(`<h1>${item ? item.name : 'Not found'}</h1>
<button>Add to basket</button>
<ul>${reviews.map((r) => `<li>${r}</li>`).join('')}</ul>`);
  };
}
