const IMPACT = ['critical', 'serious', 'moderate', 'minor'];

export function readResults(data) {
  const list = Array.isArray(data) ? data : [data];
  if (data && data.audits && data.categories) throw new Error('This is a Lighthouse report. Open it in the Lighthouse explainer instead.');
  if (!list.length || !list.every((r) => r && Array.isArray(r.violations))) throw new Error('This is not an axe-core result: it has no violations list.');
  return list;
}

// Same tag, classes, role, type and attribute names count as one component.
export function shape(html) {
  const m = /^<([a-zA-Z][\w-]*)([^>]*)>/.exec(String(html || '').trim());
  if (!m) return String(html || '').slice(0, 80);
  const attrs = [...m[2].matchAll(/([^\s=/]+)(?:\s*=\s*("[^"]*"|'[^']*'|[^\s>]+))?/g)].map(([, name, value]) => {
    if (value === undefined) return name;
    return ['class', 'role', 'type'].includes(name) ? `${name}=${value}` : `${name}="…"`;
  });
  return `<${m[1].toLowerCase()}${attrs.length ? ' ' + attrs.join(' ') : ''}>`;
}

function rules(results, key) {
  const byId = new Map();
  for (const r of results) {
    for (const v of r[key] || []) {
      let rule = byId.get(v.id);
      if (!rule) {
        rule = { id: v.id, impact: v.impact || '', help: v.help || '', description: v.description || '', helpUrl: v.helpUrl || '', wcag: (v.tags || []).filter((t) => /^wcag\d/.test(t)), count: 0, urls: [], components: new Map() };
        byId.set(v.id, rule);
      }
      if (r.url && !rule.urls.includes(r.url)) rule.urls.push(r.url);
      for (const n of v.nodes || []) {
        rule.count++;
        if (IMPACT.indexOf(n.impact) >= 0 && (IMPACT.indexOf(rule.impact) < 0 || IMPACT.indexOf(n.impact) < IMPACT.indexOf(rule.impact))) rule.impact = n.impact;
        const k = shape(n.html);
        if (!rule.components.has(k)) rule.components.set(k, []);
        rule.components.get(k).push({ target: (n.target || []).flat().join(' ▸ '), html: n.html || '', summary: n.failureSummary || '', url: r.url || '' });
      }
    }
  }
  const rank = (i) => (IMPACT.indexOf(i) < 0 ? IMPACT.length : IMPACT.indexOf(i));
  return [...byId.values()]
    .map((rule) => ({ ...rule, components: [...rule.components].map(([shape, nodes]) => ({ shape, nodes })).sort((a, b) => b.nodes.length - a.nodes.length) }))
    .sort((a, b) => rank(a.impact) - rank(b.impact) || b.count - a.count || a.id.localeCompare(b.id));
}

export function explain(data) {
  const results = readResults(data);
  const engine = results.find((r) => r.testEngine) || {};
  return {
    pages: results.map((r) => r.url || '').filter(Boolean),
    engine: engine.testEngine ? `${engine.testEngine.name} ${engine.testEngine.version}` : '',
    violations: rules(results, 'violations'),
    review: rules(results, 'incomplete'),
  };
}
