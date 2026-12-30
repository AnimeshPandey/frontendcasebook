function createSignIn({ challenge, get, verify, forget }) {
  let waiting = null;

  async function attempt(conditional, signal) {
    try {
      const value = await challenge();
      const credential = await get({ challenge: value, conditional, signal });
      const answer = await verify(credential, value);
      if (answer === 'ok') return 'signed in';
      if (answer === 'expired') return 'try again';
      if (answer !== 'unknown') return 'failed';
      await forget(credential.id);
      return 'removed';
    } catch (error) {
      if (error.name === 'AbortError') return 'replaced';
      return error.name === 'NotAllowedError' ? 'dismissed' : 'failed';
    }
  }

  return {
    autofill() {
      waiting?.abort();
      waiting = new AbortController();
      return attempt(true, waiting.signal);
    },
    button() {
      waiting?.abort();
      waiting = new AbortController();
      return attempt(false, waiting.signal);
    },
  };
}
