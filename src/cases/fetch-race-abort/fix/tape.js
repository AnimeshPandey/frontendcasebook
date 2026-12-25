const PLANTS = ['Basil', 'Fennel', 'Fig', 'Mint', 'Rose', 'Rosemary', 'Rowan', 'Rue', 'Sage', 'Thyme'];
const query = (entry) => new URL(entry.path, 'https://x').searchParams.get('q') ?? '';
const answer = (entry) => PLANTS
  .filter((name) => name.toLowerCase().startsWith(query(entry).toLowerCase()))
  .map((name, i) => ({ id: i + 1, name }));
const length = (test) => (entry) => entry.path.startsWith('/plants?') && test(query(entry).length);

// The shorter the word, the slower the reply, so an older search answers last.
export default {
  net: [
    { when: length((n) => n === 1), after: 1200, body: answer },
    { when: length((n) => n === 2), after: 900, body: answer },
    { when: length((n) => n === 3), after: 400, body: answer },
    { when: length((n) => n > 3), after: 200, body: answer },
  ],
};
