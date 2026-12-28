export function flatten(comments) {
  const rows = [];
  const stack = comments.map((comment) => [comment, 0]).reverse();
  while (stack.length) {
    const [{ id, text, replies = [] }, depth] = stack.pop();
    rows.push({ id, text, depth });
    for (let i = replies.length - 1; i >= 0; i--) stack.push([replies[i], depth + 1]);
  }
  return rows;
}
