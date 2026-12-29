export function total(lines, discountPercent = 0) {
  const sum = lines.reduce((all, { price, quantity }) => all + price * quantity, 0);
  return sum * (1 - discountPercent / 100);
}
