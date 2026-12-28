// The /debugging/ path. Titles and lines come from the pages themselves, so they cannot drift.
const fs = require('fs');
const path = require('path');
const manifest = require('./manifest.json');

const root = path.join(__dirname, '..');
const front = (file, key) => {
  const found = fs.readFileSync(file, 'utf8').match(new RegExp(`^${key}: (.*)$`, 'm'));
  if (!found) throw new Error(`causePath: no ${key} in ${file}`);
  const value = found[1].trim();
  return value.startsWith('"') ? JSON.parse(value) : value.replace(/^'|'$/g, '');
};

const guide = (slug) => {
  const file = path.join(root, 'guides/frontend', `${slug}.md`);
  return { kind: 'Guide', url: `/guides/frontend/${slug}/`, title: front(file, 'title'), line: front(file, 'description') };
};

const kase = (slug) => {
  const entry = manifest.cases.find((c) => c.slug === slug && c.status === 'live');
  if (!entry) throw new Error(`causePath: ${slug} is not a live case`);
  return { kind: 'Case', slug, url: `/${slug}/`, title: entry.title, line: front(path.join(root, 'cases', slug, 'index.njk'), 'description') };
};

const stages = [
  { name: 'Learn what happened', line: 'Find out what the person did and what the code threw.',
    items: [guide('production-debugging'), guide('session-replay-without-secrets'), guide('alerts-and-error-budgets')] },
  { name: 'Read the stack', line: 'Turn a minified error into a file and a line.',
    items: [guide('source-maps-and-stack-traces'), kase('source-maps-production')] },
  { name: 'Reproduce and narrow', line: 'Make it happen on demand, then halve what is left.',
    items: [guide('debugging-round'), guide('bisect-and-reduce'), guide('debugging-on-a-real-phone'), kase('playwright-trace-debug')] },
  { name: 'Look inside', line: 'Use the browser tools to see what the code really did.',
    items: [guide('devtools-beyond-console-log'), kase('console-shows-a-later-value'), kase('long-task-names-no-script'),
      kase('inp-long-tasks')] },
];

let n = 0;
for (const stage of stages) for (const item of stage.items) item.n = ++n;

module.exports = stages;
