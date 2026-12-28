import { LADDER, start, apply, step, playing } from './video-sim.mjs';

export const load = (code) => new Function(`${code}\nreturn pickQuality;`)();

const RATES = LADDER.map((l) => l.kbps);

function ride(chooser, ...nets) {
  let s = start();
  for (const net of nets) {
    s = apply(s, `net:${net}`);
    for (let i = 0; i < 240; i += 1) step(s, chooser);
  }
  return s;
}

const believes = (pick, buffer) => pick([...RATES], [800, 800, 12000], buffer) > Math.max(1, pick([...RATES], [800, 800, 800], buffer));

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
  check('Climbs back to the sharpest size when the network recovers', (pick) => playing(ride(pick, 'weak', 'good')) === RATES.length - 1),
  check('Does not freeze on a jumpy network', (pick) => ride(pick, 'jumpy', 'jumpy').stalls === 0),
  check('Does not believe one lucky download', (pick) => !believes(pick, 12) && !believes(pick, 20)),
];
