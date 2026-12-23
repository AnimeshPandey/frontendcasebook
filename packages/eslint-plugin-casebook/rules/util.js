import { caseUrl } from '../case.js';

export const meta = (slug, description, messages, extra = {}) => ({
  type: 'problem',
  docs: { description, url: caseUrl(slug) },
  messages: Object.fromEntries(Object.entries(messages).map(([k, v]) => [k, `${v} See ${caseUrl(slug)}`])),
  schema: [],
  ...extra,
});

export const isMember = (node, object, property) =>
  node?.type === 'MemberExpression' && !node.computed && node.property.name === property &&
  (object === undefined || (node.object.type === 'Identifier' && node.object.name === object));

export const staticString = (node) =>
  (node?.type === 'Literal' && typeof node.value === 'string') ||
  (node?.type === 'TemplateLiteral' && node.expressions.length === 0);

export const stringValue = (node) =>
  node?.type === 'Literal' ? String(node.value) : node?.type === 'TemplateLiteral' && !node.expressions.length ? node.quasis[0].value.cooked : null;

export const isFunction = (node) => node?.type === 'ArrowFunctionExpression' || node?.type === 'FunctionExpression';

export function walk(node, visit, { intoFunctions = false } = {}) {
  if (!node || typeof node.type !== 'string') return;
  if (visit(node) === false) return;
  for (const key of Object.keys(node)) {
    if (key === 'parent') continue;
    const child = node[key];
    for (const c of Array.isArray(child) ? child : [child]) {
      if (!c || typeof c.type !== 'string') continue;
      if (!intoFunctions && (isFunction(c) || c.type === 'FunctionDeclaration')) continue;
      walk(c, visit, { intoFunctions });
    }
  }
}
