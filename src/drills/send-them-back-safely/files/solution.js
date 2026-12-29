export function safeNext(next, origin) {
  return next && next.startsWith('/') ? next : '/';
}
