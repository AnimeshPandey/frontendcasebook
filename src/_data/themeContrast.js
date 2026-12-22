const tokens = require('../../lib/tokens');

const f = (n) => n.toFixed(1);
module.exports = () => tokens.THEMES.map((name) => {
  const m = tokens.measure(name);
  return { label: m.label, body: `${f(m.body)}:1`, weakest: `${f(m.weakest)}:1`, edges: `${f(m.edges)}:1`, apart: f(m.apart) };
});
