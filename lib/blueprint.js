// Checks a page's chapter order against its blueprint in src/_data/blueprints.json.
const blueprints = require('../src/_data/blueprints.json');

function caseOrder(html) {
  const blocks = blueprints.case.blocks.filter((b) => !b.by);
  const base = (id) => blocks.find((b) => id === b.id || id.startsWith(`${b.id}-`))?.id || `unknown:${id}`;
  return [...html.matchAll(/data-chapter="([^"]+)"/g)].map((m) => base(m[1]));
}

const casePattern = new RegExp(`^${blueprints.case.blocks.filter((b) => !b.by)
  .map((b) => `(${b.id} )${b.repeat ? '+' : ''}${b.required ? '' : '?'}`).join('')}$`);

// Returns a problem string, or null when the page follows the case blueprint.
function checkCase(slug, html) {
  if (blueprints.case.exceptions[slug]) return null;
  const order = caseOrder(html);
  return casePattern.test(`${order.join(' ')} `) ? null : `${slug}: chapters "${order.join(' ')}" do not follow the case blueprint`;
}

module.exports = { caseOrder, checkCase };
