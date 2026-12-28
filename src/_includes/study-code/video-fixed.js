// ladder: bit rates in kbit/s, smallest first.
// speeds: the measured speed of each piece so far, newest last.
// buffer: seconds downloaded and not yet watched.
// Pieces are 6 s and at most 30 s is held, so buffer is never above 24 here.
// Return the position in ladder of the size to fetch next.
function pickQuality(ladder, speeds, buffer) {
  if (speeds.length === 0) return 1; // start small
  if (buffer < 3) return 0;

  // Harmonic mean: one fast download cannot drag it up far.
  const recent = speeds.slice(-3);
  const speed = recent.length / recent.reduce((sum, s) => sum + 1 / s, 0);

  let best = 0;
  ladder.forEach((rate, i) => {
    if (rate <= speed * 0.8) best = i;
  });
  return buffer >= 9 ? best : Math.max(0, best - 1);
}
