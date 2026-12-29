// When to write a lesson's function from blank again. Days after each successful one: 1, 3, 7, then 21.
// A second success before the due day changes nothing: it shows memory of the last hour, not of the lesson.
const GAPS = [1, 3, 7, 21];

export const today = (now = new Date()) => [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((n) => String(n).padStart(2, '0')).join('-');

export const addDays = (day, count) => {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + count);
  return date.toISOString().slice(0, 10);
};

export const isDue = (record, day) => Boolean(record?.due) && day >= record.due;

export function afterSuccess(record, day) {
  if (record?.due && day < record.due) return record;
  const times = (record?.times ?? 0) + 1;
  return { times, due: addDays(day, GAPS[Math.min(times, GAPS.length) - 1]) };
}

export const readableDay = (day) => new Date(`${day}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
