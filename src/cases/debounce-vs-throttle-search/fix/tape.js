const PLANTS = ['Basil', 'Fennel', 'Fig', 'Mint', 'Rose', 'Rosemary', 'Rowan', 'Rue', 'Sage', 'Thyme'];
const query = (entry) => new URL(entry.path, 'https://x').searchParams.get('q') ?? '';

export default {
  net: [{
    when: (entry) => entry.path.startsWith('/plants?'),
    after: 100,
    body: (entry) => PLANTS.filter((name) => name.toLowerCase().startsWith(query(entry).toLowerCase())).map((name, i) => ({ id: i + 1, name })),
  }],
};
