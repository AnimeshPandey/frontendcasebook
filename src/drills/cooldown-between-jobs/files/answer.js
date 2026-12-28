export function slots(jobs, gap) {
  const counts = new Map();
  for (const job of jobs) counts.set(job, (counts.get(job) ?? 0) + 1);
  let most = 0;
  let tied = 0;
  for (const count of counts.values()) {
    if (count > most) {
      most = count;
      tied = 1;
    } else if (count === most) tied++;
  }
  return most === 0 ? 0 : Math.max(jobs.length, (most - 1) * (gap + 1) + tied);
}
