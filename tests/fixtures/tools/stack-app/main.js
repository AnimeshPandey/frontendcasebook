import { cartTotal } from './cart.js';
import { formatTotal } from './format.js';

export function renderSummary(cart) {
  const total = cartTotal(cart.items);
  return `Total: ${formatTotal(total)}`;
}

globalThis.renderSummary = renderSummary;
