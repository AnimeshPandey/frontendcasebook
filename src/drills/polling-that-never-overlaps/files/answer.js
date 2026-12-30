export async function poll(check, { every, tries }) {
  for (let attempt = 1; attempt <= tries; attempt++) {
    const value = await check();
    if (value !== undefined) return value;
    if (attempt < tries) await new Promise((done) => setTimeout(done, every));
  }
  throw new Error(`No result after ${tries} tries`);
}
