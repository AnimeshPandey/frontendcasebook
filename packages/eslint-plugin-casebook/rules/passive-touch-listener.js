import { meta, isMember, stringValue } from './util.js';

const TYPES = new Set(['touchstart', 'touchmove', 'wheel', 'mousewheel']);
// The DOM spec already makes these passive on window, document, <html> and <body>.
const PASSIVE_BY_DEFAULT = (o) => (o.type === 'Identifier' && ['window', 'document', 'globalThis', 'self'].includes(o.name)) ||
  isMember(o, 'document', 'body') || isMember(o, 'document', 'documentElement');

export default {
  meta: meta('passive-scroll-listener', 'Require an explicit passive option on touch and wheel listeners', {
    passive: 'The browser waits for this {{type}} listener before it scrolls, so a slow handler makes swipes stutter. Add { passive: true }, or { passive: false } if it must call preventDefault().',
  }),
  create(context) {
    return {
      CallExpression(node) {
        const c = node.callee;
        if (c.type !== 'MemberExpression' || c.computed || c.property.name !== 'addEventListener') return;
        const type = stringValue(node.arguments[0]);
        if (!TYPES.has(type) || PASSIVE_BY_DEFAULT(c.object)) return;
        const opts = node.arguments[2];
        if (opts && opts.type !== 'ObjectExpression' && opts.type !== 'Literal') return;
        if (opts?.type === 'ObjectExpression' && opts.properties.some((p) => p.type !== 'Property' || (p.key.name ?? p.key.value) === 'passive')) return;
        context.report({ node, messageId: 'passive', data: { type } });
      },
    };
  },
};
