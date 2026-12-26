const fs = require('fs');
const path = require('path');

const DIR = path.join(__dirname, '../../packages/agent-tape/nasty');
const GROUPS = [['restless-answer', 'Streaming answers'], ['approve-before-it-sends', 'Approvals'], ['agent-draws-the-screen', 'Screens the agent draws']];
const tapes = fs.readdirSync(DIR).filter((f) => f.endsWith('.json')).map((file) => ({ file, ...JSON.parse(fs.readFileSync(path.join(DIR, file), 'utf8')) }));

module.exports = GROUPS.map(([slug, title]) => ({ slug, title, tapes: tapes.filter((t) => t.from === slug) }));
