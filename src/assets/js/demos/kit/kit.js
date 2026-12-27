// HTML helpers for demos; the classes live in src/assets/css/demo-kit.css.
// A type in attrs replaces the default: a repeated attribute would be ignored.
export const btn = (label, attrs = '', primary = false) =>
  `<button${/(^|\s)type=/.test(attrs) ? '' : ' type="button"'} class="dk-btn${primary ? ' dk-btn--primary' : ''}"${attrs ? ` ${attrs}` : ''}>${label}</button>`;

// tone: 'ok' | 'bad' | 'warn'; demo-loader adds the matching mark.
export const status = (text, tone) => `<strong class="dk-${tone}">${text}</strong>`;
