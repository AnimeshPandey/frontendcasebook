/* When a question comes back, and which ones a session asks. No DOM, so Node tests it. */

// Days until a question answered solidly once, twice, three times and more is asked again.
export const SOLID_DAYS = [3, 7, 16, 35, 60];

const DAY = 86_400_000;
export const addDays = (day, n) => new Date(Date.parse(`${day}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);

/* `card` is what is kept for one question: how many solid answers in a row, and when it is due.
 * Missed starts again and is due at once. Partly keeps the count and is due in two days. */
export function schedule(card, rating, today) {
  const streak = card?.streak ?? 0;
  if (rating === 'solid') return { streak: streak + 1, due: addDays(today, SOLID_DAYS[Math.min(streak, SOLID_DAYS.length - 1)]) };
  if (rating === 'partly') return { streak, due: addDays(today, 2) };
  return { streak: 0, due: today };
}

/* The cards in what was stored, leaving out anything this page did not write: a hand edited or half
 * written value must not stop the page. */
export function cardsFrom(text) {
  let stored;
  try { stored = JSON.parse(text); } catch { return {}; }
  const cards = Object.entries(Object(stored?.cards));
  return Object.fromEntries(cards.filter(([, c]) => Number.isInteger(c?.streak) && c.streak >= 0 && /^\d{4}-\d{2}-\d{2}$/.test(c.due)));
}

const shuffled = (list, random) => {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
};

// One from each guide in turn, so that a session is not five questions on one subject.
function spread(list, random) {
  const groups = new Map();
  for (const q of shuffled(list, random)) {
    if (!groups.has(q.guide)) groups.set(q.guide, []);
    groups.get(q.guide).push(q);
  }
  const queues = shuffled([...groups.values()], random);
  const out = [];
  for (let i = 0; out.length < list.length; i += 1) for (const queue of queues) if (queue[i]) out.push(queue[i]);
  return out;
}

/* Due questions first, the longest waiting first. Then ones never asked. Then, only if the
 * session is still short, the ones that are due soonest. `cards` maps a question id to its card. */
export function pick(pool, cards, today, count, random = Math.random) {
  const due = [];
  const fresh = [];
  const later = [];
  for (const q of pool) {
    const card = cards[q.id];
    if (!card) fresh.push(q);
    else (card.due <= today ? due : later).push(q);
  }
  const byDue = (a, b) => cards[a.id].due.localeCompare(cards[b.id].due);
  return [...due.sort(byDue), ...spread(fresh, random), ...later.sort(byDue)].slice(0, count);
}
