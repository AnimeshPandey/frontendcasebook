import stylelint from 'stylelint';
import { caseUrl } from '../case.js';

const { createPlugin, utils: { report, ruleMessages } } = stylelint;

export function rule(name, slug, message, check) {
  const ruleName = `@frontendcasebook/${name}`;
  const messages = ruleMessages(ruleName, { rejected: (...a) => `${typeof message === 'function' ? message(...a) : message} See ${caseUrl(slug)}` });
  const fn = (primary) => (root, result) => {
    if (!primary) return;
    check(root, (node, ...a) => report({ ruleName, result, node, message: messages.rejected(...a), word: node.prop }));
  };
  fn.ruleName = ruleName;
  fn.messages = messages;
  fn.meta = { url: caseUrl(slug) };
  return createPlugin(ruleName, fn);
}

export const siblings = (decl) => (decl.parent?.nodes ?? []).filter((n) => n.type === 'decl');
