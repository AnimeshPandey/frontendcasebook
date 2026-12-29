export function render(root, { author, text, website }) {
  const name = website ? `<a href="${website}">${author}</a>` : author;
  root.innerHTML = `<article><h3>${name}</h3><p>${text}</p></article>`;
}
