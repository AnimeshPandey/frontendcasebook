// createHead(page) returns what your server puts in <head> for one page.
// page has url, title, description, image { path, hash } and private,
// which is true for a page that needs sign-in. A preview service reads
// this HTML. Write as if it runs none of the script in it.
function createHead(page) {
  return `<title>Bela's</title>
<script>
  document.title = ${JSON.stringify(page.title)};
  const tag = document.createElement('meta');
  tag.setAttribute('property', 'og:title');
  tag.content = document.title;
  document.head.append(tag);
</script>`;
}
