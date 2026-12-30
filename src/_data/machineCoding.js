// The machine coding rounds. Each folder in src/machine-coding holds one: round.json, the page it starts
// from, the reader's starter, one solution, the fake server (tape.js) and the tests.
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..', 'machine-coding');

module.exports = () => fs.readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory()).map((dir) => {
  const read = (file) => fs.readFileSync(path.join(root, dir.name, file), 'utf8');
  const round = JSON.parse(read('round.json'));
  const starter = read('main.js');
  const page = read('index.html');
  return {
    ...round,
    slug: dir.name,
    starter,
    page,
    solution: read('solution.js'),
    // What <casebook-sandbox> takes.
    exercise: {
      runtime: 'dom',
      title: 'Your code',
      edit: ['main.js'],
      files: { 'main.js': starter, 'index.html': page },
      tests: round.requirements,
      testSource: read('tests.js'),
      tape: read('tape.js'),
    },
  };
}).sort((a, b) => a.order - b.order);
