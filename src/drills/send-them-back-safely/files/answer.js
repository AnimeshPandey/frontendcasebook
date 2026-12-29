export function safeNext(next, origin) {
  if (!next) return '/';
  let url;
  try {
    url = new URL(next, origin);
  } catch {
    return '/';
  }
  const path = url.pathname + url.search + url.hash;
  // A path that starts with two slashes names another host when it is used on its own.
  return url.origin === origin && path.startsWith('/') && !path.startsWith('//') ? path : '/';
}
