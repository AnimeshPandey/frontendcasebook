import { meta, isMember, staticString } from './util.js';


const ESCAPE = /^(esc|escape|escapeHtml|escapeHTML|htmlEscape|encodeHTML|sanitize)$/;
const callee = (n) => (n.callee.type === 'Identifier' ? n.callee.name : !n.callee.computed && n.callee.property?.name);
const safe = (n) => {
  if (!n) return false;
  if (staticString(n) || (n.type === 'Literal' && typeof n.value !== 'object')) return true;
  if (n.type === 'CallExpression') return ESCAPE.test(callee(n) || '');
  if (n.type === 'TemplateLiteral') return n.expressions.every(safe);
  if (n.type === 'BinaryExpression' && n.operator === '+') return safe(n.left) && safe(n.right);
  if (n.type === 'ConditionalExpression') return safe(n.consequent) && safe(n.alternate);
  return false;
};

export default {
  meta: meta('xss-innerhtml-trap', 'Disallow HTML sinks fed with data that is not sanitized', {
    sink: '{{sink}} parses this value as HTML, so text from users or the network can run script. Use textContent or build elements, or pass every value through an escape function or DOMPurify.sanitize().',
  }),
  create(context) {
    const report = (node, sink) => context.report({ node, messageId: 'sink', data: { sink } });
    return {
      AssignmentExpression(node) {
        const l = node.left;
        if (l.type === 'MemberExpression' && !l.computed && ['innerHTML', 'outerHTML'].includes(l.property.name) && !safe(node.right)) report(node, l.property.name);
      },
      CallExpression(node) {
        const c = node.callee;
        if (c.type !== 'MemberExpression' || c.computed) return;
        if (c.property.name === 'insertAdjacentHTML' && node.arguments[1] && !safe(node.arguments[1])) report(node, 'insertAdjacentHTML');
        if ((isMember(c, 'document', 'write') || isMember(c, 'document', 'writeln')) && node.arguments.some((a) => !safe(a))) report(node, `document.${c.property.name}`);
      },
      JSXAttribute(node) {
        if (node.name.name !== 'dangerouslySetInnerHTML') return;
        const o = node.value?.expression;
        const html = o?.type === 'ObjectExpression' && o.properties.find((p) => p.type === 'Property' && (p.key.name ?? p.key.value) === '__html');
        if (!html || !safe(html.value)) report(node, 'dangerouslySetInnerHTML');
      },
    };
  },
};
