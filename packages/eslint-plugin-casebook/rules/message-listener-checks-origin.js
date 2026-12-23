import { meta, isFunction, isMember, stringValue, walk } from './util.js';

const LOOSE = new Set(['includes', 'endsWith', 'startsWith', 'indexOf', 'match', 'search']);

function check(context, node, fn) {
  if (!isFunction(fn)) return;
  const p = fn.params[0];
  // A sandboxed frame's origin is "null", so matching event.source is the check there.
  let origin = null;
  let source = () => false;
  if (p?.type === 'Identifier') {
    origin = (n) => isMember(n, p.name, 'origin');
    source = (n) => isMember(n, p.name, 'source');
  } else if (p?.type === 'ObjectPattern') {
    const bound = (key) => p.properties.find((x) => x.type === 'Property' && x.key.name === key)?.value;
    const o = bound('origin');
    const s = bound('source');
    if (o?.type === 'Identifier') origin = (n) => n.type === 'Identifier' && n.name === o.name;
    if (s?.type === 'Identifier') source = (n) => n.type === 'Identifier' && n.name === s.name;
  }
  if (!origin) origin = () => false;
  let seen = false;
  walk(fn.body, (n) => {
    if (n.type === 'MemberExpression' && !n.computed && LOOSE.has(n.property.name) && origin(n.object)) {
      context.report({ node: n, messageId: 'loose', data: { method: n.property.name } });
      seen = true;
    }
    if (origin(n) || source(n)) seen = true;
  }, { intoFunctions: true });
  if (!seen) context.report({ node, messageId: 'missing' });
}

export default {
  meta: meta('postmessage-origin-check', 'Require an exact origin check in window message listeners', {
    missing: 'This listener acts on messages from any window. Return early unless event.origin === the exact origin you expect, and check event.source is the window you expect.',
    loose: 'origin.{{method}}() also accepts other origins that contain the same text. Compare with === against the exact origin.',
  }),
  create(context) {
    return {
      CallExpression(node) {
        if (isMember(node.callee, 'window', 'addEventListener') && stringValue(node.arguments[0]) === 'message') check(context, node, node.arguments[1]);
      },
      AssignmentExpression(node) {
        if (isMember(node.left, 'window', 'onmessage')) check(context, node, node.right);
      },
    };
  },
};
