import { get, post } from 'casebook/net';

const PANELS = ['orders', 'revenue', 'visitors', 'errors'];
const message = document.querySelector('[role="status"]');

let session = 0; // Goes up with every refresh that works.
let refreshing = null;
let signedOut = false;

function refresh() {
  // Everyone who asks while one is running gets the same promise.
  refreshing ??= post('/session/refresh')
    .then(() => { session += 1; })
    .catch((error) => {
      // Only a refusal ends the session. A network error or a 500 can be tried again.
      if (error.status === 401) {
        signedOut = true;
        message.textContent = 'Your session has ended. Please sign in again.';
      } else message.textContent = 'That did not load. Press Load to try again.';
      throw error;
    })
    .finally(() => { refreshing = null; });
  return refreshing;
}

async function withSession(path) {
  if (signedOut) throw new Error('Signed out');
  const sentWith = session;
  try {
    return await get(path);
  } catch (error) {
    if (error.status !== 401 || signedOut) throw error;
    // If the session has been replaced since this request left, the refusal is out of date.
    if (sentWith === session) await refresh();
    return get(path);
  }
}

document.querySelector('button').addEventListener('click', () => {
  if (signedOut) return;
  message.textContent = '';
  for (const name of PANELS) {
    const cell = document.querySelector('#' + name);
    cell.textContent = 'loading';
    withSession('/panels/' + name).then(
      ({ value }) => { cell.textContent = value; },
      () => { cell.textContent = 'not loaded'; },
    );
  }
});
