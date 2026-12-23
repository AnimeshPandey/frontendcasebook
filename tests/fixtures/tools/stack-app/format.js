const money = new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP' });

export function formatTotal(pence) {
  return money.format(pence / 100);
}
