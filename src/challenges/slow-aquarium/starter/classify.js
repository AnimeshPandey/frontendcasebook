// Given. Stands in for slow work you cannot make faster.
export function classify(fish) {
  window.__classified = (window.__classified ?? 0) + 1;
  let x = fish.seed;
  for (let i = 0; i < 150000; i++) x = (x * 16807) % 2147483647;
  return x ? fish.kind : '';
}
