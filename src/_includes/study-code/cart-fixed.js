function mergeCarts(saved, device, stock) {
  const seen = new Map();
  for (const { id, qty, price } of [...saved, ...device]) {
    seen.set(id, { asked: Math.max(qty, seen.get(id)?.asked ?? 0), price });
  }
  const lines = [...seen].map(([id, { asked, price }]) => {
    const today = stock[id];
    return { id, asked, qty: Math.min(asked, today.left), price: today.price, was: price === today.price ? null : price };
  });
  return { lines, total: lines.reduce((sum, line) => sum + line.qty * line.price, 0) };
}
