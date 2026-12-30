export async function retry(task, { tries, wait }) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await task();
    } catch (error) {
      if (attempt >= tries) throw error;
      await new Promise((done) => setTimeout(done, wait * 2 ** (attempt - 1)));
    }
  }
}
