import { meta, isFunction, walk } from './util.js';

const EFFECTS = new Set(['useEffect', 'useLayoutEffect']);
const isEffect = (call) => call?.type === 'CallExpression' &&
  ((call.callee.type === 'Identifier' && EFFECTS.has(call.callee.name)) ||
   (call.callee.type === 'MemberExpression' && !call.callee.computed && EFFECTS.has(call.callee.property.name)));
const isFetch = (c) => (c.type === 'Identifier' && c.name === 'fetch') ||
  (c.type === 'MemberExpression' && !c.computed && c.property.name === 'fetch' && c.object.type === 'Identifier' && ['window', 'globalThis'].includes(c.object.name));

function returnsCleanup(fn) {
  if (fn.body.type !== 'BlockStatement') return false;
  let found = false;
  walk(fn.body, (n) => { if (n.type === 'ReturnStatement' && n.argument) found = true; });
  return found;
}

// Cancelling a save would lose it, so only reads are reported.
function changesServer(options) {
  if (options?.type !== 'ObjectExpression') return false;
  const m = options.properties.find((p) => p.type === 'Property' && !p.computed && (p.key.name ?? p.key.value) === 'method');
  return Boolean(m) && !(m.value.type === 'Literal' && /^(get|head)$/i.test(String(m.value.value)));
}

export default {
  meta: meta('abort-controller-ghost-updates', 'Require a cleanup in effects that fetch', {
    cleanup: 'This effect fetches but returns no cleanup, so a slow response for old props can land after a newer one, or after unmount. Pass an AbortController signal to fetch and return () => controller.abort().',
  }),
  create(context) {
    return {
      CallExpression(node) {
        if (!isFetch(node.callee) || changesServer(node.arguments[1])) return;
        const effectFn = context.sourceCode.getAncestors(node).reverse().find((a) => isFunction(a) && isEffect(a.parent) && a.parent.arguments[0] === a);
        if (effectFn && !returnsCleanup(effectFn)) context.report({ node, messageId: 'cleanup' });
      },
    };
  },
};
