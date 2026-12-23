import { meta, isMember, stringValue } from './util.js';

const TOKEN = /token|jwt|bearer/i;
const storage = (n) => (n?.type === 'Identifier' && n.name === 'localStorage') || isMember(n, 'window', 'localStorage');

export default {
  meta: meta('oauth-pkce-spa-session', 'Disallow writing tokens to localStorage', {
    token: 'A token in localStorage is read by every tab, which then refresh it at once, and by any script on the page. Keep tokens in memory.',
  }),
  create(context) {
    const check = (node, key) => { if (key && TOKEN.test(key)) context.report({ node, messageId: 'token' }); };
    return {
      CallExpression(node) {
        const c = node.callee;
        if (c.type === 'MemberExpression' && !c.computed && c.property.name === 'setItem' && storage(c.object)) check(node, stringValue(node.arguments[0]));
      },
      AssignmentExpression(node) {
        const l = node.left;
        if (l.type === 'MemberExpression' && storage(l.object)) check(node, l.computed ? stringValue(l.property) : l.property.name);
      },
    };
  },
};
