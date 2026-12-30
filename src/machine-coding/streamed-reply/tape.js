// The fake server: four pieces, with the connection dropping once before the third.
const piece = (from, next, text, done = false, after = 300) => ({ when: `GET /reply?from=${from}`, after, body: { text, next, done } });

export default {
  net: [
    piece(0, 1, 'Use a <dialog> element. '),
    piece(1, 2, 'Open it with showModal(), '),
    { when: 'GET /reply?from=2', after: 300, times: 1, status: 503, body: 'Connection dropped' },
    piece(2, 3, 'and focus moves inside it. '),
    piece(3, 4, 'Escape closes it & focus goes back. Write &lt; for a less than sign.', true, 3000),
  ],
};
