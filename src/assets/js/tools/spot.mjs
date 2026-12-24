export const START = '2026-12-24';
export const TRIES = 3;
const DAY = 864e5;
const utc = (d) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());

export const dayNumber = (date = new Date()) => Math.floor((utc(date) - Date.parse(`${START}T00:00:00Z`)) / DAY) + 1;
export const puzzleFor = (n, list) => list[(((n - 1) % list.length) + list.length) % list.length];

export function guess(puzzle, picks) {
  const hit = picks.findIndex((line) => puzzle.bug.includes(line));
  const found = hit >= 0;
  return { found, tries: found ? hit + 1 : picks.length, over: found || picks.length >= TRIES };
}

export function shareText(n, puzzle, picks, url) {
  const { found, tries } = guess(puzzle, picks);
  const marks = picks.slice(0, tries).map((l) => (puzzle.bug.includes(l) ? '🟩' : '🟥')).join('');
  return [`Spot the bug${n ? ` #${n}` : ''}${puzzle.title ? `: ${puzzle.title}` : ''}`, `${found ? `Found it on try ${tries} of ${TRIES}` : `Missed it in ${TRIES} tries`} ${marks}`, url].join('\n');
}
