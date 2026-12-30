export async function retry(task, { tries, wait }) {
  for (let i = 0; i < tries; i++) {
    try {
      return task();
    } catch (error) {}
  }
}
