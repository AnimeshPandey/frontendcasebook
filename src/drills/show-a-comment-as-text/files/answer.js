const isWeb = (value) => {
  try {
    return ['http:', 'https:'].includes(new URL(value).protocol);
  } catch {
    return false;
  }
};

export function render(root, { author, text, website }) {
  const article = document.createElement('article');
  const heading = article.appendChild(document.createElement('h3'));
  let name = heading;
  if (website && isWeb(website)) {
    name = heading.appendChild(document.createElement('a'));
    // The address that was checked, not the string: on the page, `https:/logout` would mean another one.
    name.href = new URL(website).href;
    name.rel = 'noopener noreferrer ugc';
  }
  name.textContent = author;
  article.appendChild(document.createElement('p')).textContent = text;
  root.replaceChildren(article);
}
