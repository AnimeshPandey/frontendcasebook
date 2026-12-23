import { meta, isFunction, isMember, walk } from './util.js';

const RANDOM = [['Math', 'random'], ['Date', 'now'], ['crypto', 'randomUUID']];

function indexParam(node, ancestors) {
  for (const a of [...ancestors].reverse()) {
    if (!isFunction(a)) continue;
    const call = a.parent;
    if (call?.type === 'CallExpression' && call.arguments[0] === a && isMember(call.callee, undefined, 'map') && a.params[1]?.type === 'Identifier') return a.params[1].name;
  }
  return null;
}

export default {
  meta: meta('key-prop-identity', 'Disallow array indexes and random values as React keys', {
    index: 'An index key ties each item\'s state to its position, so deleting or sorting moves state to the wrong row. Use a stable id from the data.',
    random: 'A key made on every render remounts the item each time, losing its state and focus. Use a stable id from the data.',
  }),
  create(context) {
    return {
      JSXAttribute(node) {
        if (node.name.name !== 'key' || node.value?.type !== 'JSXExpressionContainer') return;
        const expr = node.value.expression;
        if (expr.type === 'CallExpression' && RANDOM.some(([o, p]) => isMember(expr.callee, o, p))) return context.report({ node, messageId: 'random' });
        const index = indexParam(node, context.sourceCode.getAncestors(node));
        if (!index) return;
        const names = new Set();
        walk(expr, (n) => {
          if (n.type === 'MemberExpression' && !n.computed) { walk(n.object, (m) => { if (m.type === 'Identifier') names.add(m.name); }); return false; }
          if (n.type === 'CallExpression' && n.callee.type === 'Identifier' && n.callee.name === 'String') { n.arguments.forEach((x) => walk(x, (m) => { if (m.type === 'Identifier') names.add(m.name); })); return false; }
          if (n.type === 'Identifier') names.add(n.name);
        });
        if (names.size === 1 && names.has(index)) context.report({ node, messageId: 'index' });
      },
    };
  },
};
