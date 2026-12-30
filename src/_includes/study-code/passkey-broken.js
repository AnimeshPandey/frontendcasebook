function createSignIn({ challenge, get, verify, forget }) {
  const first = challenge();

  async function attempt(conditional) {
    try {
      const value = await first;
      const credential = await get({ challenge: value, conditional });
      const answer = await verify(credential, value);
      return answer === 'ok' ? 'signed in' : 'failed';
    } catch {
      return 'failed';
    }
  }

  return { autofill: () => attempt(true), button: () => attempt(false) };
}
