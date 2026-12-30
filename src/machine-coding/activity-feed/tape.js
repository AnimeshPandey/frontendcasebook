// The fake server: three pages, one failure and one row that turns up twice.
const row = (id, text) => ({ id, text });

export default {
  net: [
    { when: 'GET /events', after: 400, body: { items: [row(9, 'Signed in from a new phone'), row(8, 'Password changed'), row(7, 'Added a payment card')], next: 'c7' } },
    { when: 'GET /events?after=c7', after: 400, times: 1, status: 503, body: 'Try again' },
    { when: 'GET /events?after=c7', after: 400, body: { items: [row(7, 'Added a payment card'), row(6, 'Invited a colleague'), row(5, 'Exported the data')], next: 'c5' } },
    { when: 'GET /events?after=c5', after: 400, body: { items: [row(4, 'Signed in'), row(3, 'Account created')], next: null } },
  ],
};
