import { get, post } from 'casebook/net';

async function load(name) {
  let reply;
  try {
    reply = await get('/panels/' + name);
  } catch {
    // Refresh and try again. Run the tests to see what four of these do at once.
    await post('/session/refresh');
    reply = await get('/panels/' + name);
  }
  document.querySelector('#' + name).textContent = reply.value;
}

document.querySelector('button').addEventListener('click', () => {
  ['orders', 'revenue', 'visitors', 'errors'].forEach(load);
});
