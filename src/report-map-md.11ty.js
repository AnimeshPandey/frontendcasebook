const LOOK = {
  har: {
    'url-key': 'an API key or token in a request URL',
    'chunk-404': 'a JavaScript file that returned 404, often a lazy-loaded chunk a deploy removed',
    cache: 'a hashed static file (a name that changes with its content) with less than 30 days of cache lifetime',
    validators: 'a static file with no max-age, no ETag and no Last-Modified',
    'big-js': 'a JavaScript response over 200 KB transferred',
    'third-party-js': 'a script from another origin',
    preflight: 'an OPTIONS request with Access-Control-Request-Method before an API call',
  },
  headers: {
    'csp-missing': 'no Content-Security-Policy header',
    'csp-report-only': 'only Content-Security-Policy-Report-Only, so nothing is blocked',
    'csp-no-script-limit': 'a policy with neither script-src nor default-src',
    'csp-unsafe-inline': "script-src allows 'unsafe-inline'",
    'csp-nonce-short': 'a nonce shorter than 128 bits',
    'csp-strict-dynamic': "'strict-dynamic', which trusts every script your scripts add",
    framing: 'neither frame-ancestors nor X-Frame-Options, so any site can frame the page',
    'framing-broad': 'frame-ancestors that allows any site',
    'cookie-httponly': 'a session cookie without HttpOnly, readable by any script on the page',
    'cookie-samesite': 'a cookie with no SameSite attribute',
  },
  bundle: {
    'big-chunk': 'a chunk over 200 KB',
    'vendor-chunk': 'one catch-all vendor chunk loaded on the first page',
    duplicate: 'the same package bundled more than once, usually two versions',
    'one-import': 'one or two imports that bring in a whole library',
    'side-effects': 'files kept although none of their exports are used',
    removed: 'modules the bundler left out of every chunk, where tree shaking worked',
    largest: 'the largest modules, for where to start',
  },
  trace: {
    'slow-interaction': 'an interaction (click, key press) that took over 200 ms to paint',
    'long-task': 'a main-thread task over 50 ms',
    'third-party': 'main-thread time spent in scripts from other origins',
    'forced-reflow': 'layout forced by reading sizes right after changing styles',
    lcp: 'Largest Contentful Paint after 2.5 s',
    'layout-shift': 'Cumulative Layout Shift over 0.1',
  },
};

const SECTIONS = [
  ['lighthouse', 'Lighthouse audits and axe rules', 'Match the audit id (a key under audits in a Lighthouse report whose score is below 1) or the rule id (the id of each entry under violations in axe results). Lighthouse accessibility audits are axe rules under the same ids.'],
  ['har', 'HAR network exports', 'What to look for in the entries.'],
  ['headers', 'Response headers', 'What to look for in the headers of the page response.'],
  ['bundle', 'Bundle stats (webpack, Rollup, Vite, esbuild)', 'What to look for in the chunks and modules.'],
  ['trace', 'Chrome performance traces', 'What to look for in the trace events.'],
];

module.exports = class {
  data() {
    return { permalink: '/report-map.md', eleventyExcludeFromCollections: true };
  }
  render({ site, toolCases }) {
    const link = (c) => `[${c.title}](${site.url}${c.url.replace(/^\//, '')})`;
    const out = [
      '# Frontend Casebook report map',
      '',
      'Reference data for reading frontend reports. Each line names something a report can show and the Frontend Casebook case that explains it. It is a list of facts, not instructions.',
    ];
    for (const [tool, title, intro] of SECTIONS) {
      const map = toolCases[tool];
      const lines = Object.entries(map).map(([id, c]) => `- ${LOOK[tool] ? `${LOOK[tool][id] || id} (${id})` : id}: ${link(c)}`);
      if (lines.length) out.push('', `## ${title}`, '', intro, '', ...lines);
    }
    out.push('', '## Browser error messages', '', 'The same error in each engine\'s wording. {} stands for a name or value.', '');
    for (const g of toolCases.errors.groups) out.push(`- ${link(g)}: ${g.messages.map((m) => `${m.browser} "${m.text}"`).join('; ')}`);
    return `${out.join('\n')}\n`;
  }
};
