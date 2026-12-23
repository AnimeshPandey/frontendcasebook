import { meta } from './util.js';

const FRESH = new Set(['ObjectExpression', 'ArrayExpression', 'ArrowFunctionExpression', 'FunctionExpression']);

function isProvider(name) {
  if (name.type === 'JSXMemberExpression') return name.property.name === 'Provider';
  return name.type === 'JSXIdentifier' && /Context$/.test(name.name);
}

export default {
  meta: meta('context-rerender-storm', 'Require context values to keep their identity between renders', {
    fresh: 'This context value is a new object on every render, so every consumer re-renders whenever this component does. Wrap it in useMemo.',
  }),
  create(context) {
    return {
      JSXOpeningElement(node) {
        if (!isProvider(node.name)) return;
        const attr = node.attributes.find((a) => a.type === 'JSXAttribute' && a.name.name === 'value');
        const e = attr?.value?.expression;
        if (!e) return;
        if (FRESH.has(e.type)) return context.report({ node: attr, messageId: 'fresh' });
        if (e.type !== 'Identifier') return;
        let scope = context.sourceCode.getScope(node);
        let v = null;
        for (; scope && !v; scope = scope.upper) v = scope.set.get(e.name);
        const def = v?.defs[0];
        if (def?.type === 'Variable' && FRESH.has(def.node.init?.type) && v.scope.type !== 'module' && v.scope.type !== 'global') context.report({ node: attr, messageId: 'fresh' });
      },
    };
  },
};
