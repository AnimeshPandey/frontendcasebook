export async function series(jobs) {
  const results = [];
  for (const job of jobs) results.push(await job());
  return results;
}
