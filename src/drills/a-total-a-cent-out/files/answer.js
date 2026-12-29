export function total(lines, discountPercent = 0) {
  const cents = lines.reduce((all, { price, quantity }) => all + Math.round(price * 100) * quantity, 0);
  // The discount is made whole too, so there is one division and a half cent stays exactly a half.
  const keep = 10000 - Math.round(discountPercent * 100);
  return Math.round((cents * keep) / 10000) / 100;
}
