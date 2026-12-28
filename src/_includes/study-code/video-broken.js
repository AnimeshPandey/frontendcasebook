// ladder: bit rates in kbit/s, smallest first.
// speeds: the measured speed of each piece so far, newest last.
// buffer: seconds downloaded and not yet watched.
// Return the position in ladder of the size to fetch next.
function pickQuality(ladder, speeds, buffer) {
  if (speeds.length === 0) {
    return ladder.length - 1;
  }
  const speed = speeds[speeds.length - 1];
  let best = 0;
  ladder.forEach((rate, i) => {
    if (rate <= speed) best = i;
  });
  return best;
}
