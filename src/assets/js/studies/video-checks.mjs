import { LADDER, start, apply, step, playing } from './video-sim.mjs';

export const load = (code) => new Function(`${code}\nreturn pickQuality;`)();

const RATES = LADDER.map((l) => l.kbps);

function ride(chooser, net, seconds) {
  const s = apply(start(), `net:${net}`);
  for (let i = 0; i < seconds * 4; i += 1) step(s, chooser);
  return s;
}

const check = (name, body) => ({
  name,
  async passes(chooser) {
    try {
      return body(chooser);
    } catch {
      return false;
    }
  },
});

export const checks = [
  check('Starts with a small piece', (pick) => [0, 1].includes(pick([...RATES], [], 0))),
  check('Takes the smallest when almost nothing is buffered', (pick) => pick([...RATES], [12000, 12000, 12000], 1) === 0),
  check('Reaches the sharpest size on a good network', (pick) => playing(ride(pick, 'good', 60)) === RATES.length - 1),
  check('Does not freeze on a jumpy network', (pick) => ride(pick, 'jumpy', 120).stalls === 0),
  check('Does not believe one lucky download', (pick) => pick([...RATES], [800, 800, 12000], 12) <= 1),
];
