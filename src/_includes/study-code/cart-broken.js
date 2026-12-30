function mergeCarts(saved, device, stock) {
  const lines = device.length ? device : saved;
  for (const line of lines) line.price = stock[line.id].price;
  return { lines, total: lines.reduce((sum, line) => sum + line.price, 0) };
}
