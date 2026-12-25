import noTokenInLocalStorage from './rules/no-token-in-local-storage.js';
import fetchInEffectNeedsCleanup from './rules/fetch-in-effect-needs-cleanup.js';
import imgNeedsDimensions from './rules/img-needs-dimensions.js';
import noIndexKey from './rules/no-index-key.js';
import messageListenerChecksOrigin from './rules/message-listener-checks-origin.js';
import noHtmlFromData from './rules/no-html-from-data.js';
import passiveTouchListener from './rules/passive-touch-listener.js';
import contextValueMemo from './rules/context-value-memo.js';

const rules = {
  'no-token-in-local-storage': noTokenInLocalStorage,
  'fetch-in-effect-needs-cleanup': fetchInEffectNeedsCleanup,
  'img-needs-dimensions': imgNeedsDimensions,
  'no-index-key': noIndexKey,
  'message-listener-checks-origin': messageListenerChecksOrigin,
  'no-html-from-data': noHtmlFromData,
  'passive-touch-listener': passiveTouchListener,
  'context-value-memo': contextValueMemo,
};

const plugin = { meta: { name: '@frontendcasebook/eslint-plugin', version: '0.1.0' }, rules, configs: {} };
plugin.configs.recommended = {
  plugins: { '@frontendcasebook': plugin },
  rules: Object.fromEntries(Object.keys(rules).map((r) => [`@frontendcasebook/${r}`, 'warn'])),
};

export default plugin;
