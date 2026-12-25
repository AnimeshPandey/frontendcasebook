const fs = require('fs');
const path = require('path');

const ORDER = ['departure-board', 'plant-finder', 'lights-out', 'slow-aquarium', 'restless-answer', 'approve-before-it-sends', 'agent-draws-the-screen'];
const DIR = path.join(__dirname, '../challenges');
const front = (text, key) => JSON.parse(new RegExp(`^${key}: (".*")$`, 'm').exec(text)[1]);

module.exports = ORDER.map((slug) => {
  const page = fs.readFileSync(path.join(DIR, slug, 'index.njk'), 'utf8');
  const { level, minutes, area, stages } = JSON.parse(fs.readFileSync(path.join(DIR, slug, 'challenge.json'), 'utf8'));
  return { slug, url: `/challenges/${slug}/`, title: front(page, 'title'), description: front(page, 'description'), level, minutes, area, stages: stages.length };
});
