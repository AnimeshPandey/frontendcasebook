import { get, post } from 'casebook/net';

const approvals = document.querySelector('#approvals');

// Says yes to everything it is asked. Run the tests to see what that does.
async function follow(after = 0) {
  const { events, last } = await get('/run?after=' + after);
  for (const event of events) {
    if (event.type !== 'approval') continue;
    approvals.append(Object.assign(document.createElement('p'), { textContent: event.action }));
    await post('/run/decision', { call: event.call, revision: event.revision, approved: true });
  }
  follow(last);
}

follow();
