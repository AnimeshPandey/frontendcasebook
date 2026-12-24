const sum = (a) => a.reduce((x, y) => x + y, 0);
const norm = (m) => {
  const total = sum(m.criteria.map((c) => Math.max(0, c.weight)));
  return m.criteria.map((c) => (total ? Math.max(0, c.weight) / total : 1 / m.criteria.length));
};

export function fromBook(table) {
  const criteria = table.head.slice(1, -1).map((h) => {
    const [, name, w] = h.match(/^(.*) \(([\d.]+)\)$/);
    return { name, weight: Number(w) };
  });
  return { criteria, options: table.rows.map((r) => ({ name: r[0], scores: r.slice(1, -1).map(Number) })) };
}

export function totals(m) {
  const w = norm(m);
  return m.options.map((o) => sum(o.scores.map((s, i) => s * w[i])));
}

export function ranking(m) {
  const t = totals(m);
  return m.options.map((o, i) => ({ name: o.name, total: t[i], i })).sort((a, b) => b.total - a.total || a.i - b.i);
}

// Raise or lower one weight, scale the rest so they still add to 1, and find where another option takes the lead.
export function flips(m) {
  if (m.options.length < 2) return [];
  const w = norm(m);
  const [win] = ranking(m);
  const out = [];
  m.criteria.forEach((c, i) => {
    const rest = 1 - w[i];
    const lines = m.options.map((o) => {
      const other = rest > 0 ? (sum(o.scores.map((s, j) => s * w[j])) - o.scores[i] * w[i]) / rest : 0;
      return { a: o.scores[i] - other, b: other };
    });
    const leader = (x) => lines.reduce((best, l, k) => (l.a * x + l.b > lines[best].a * x + lines[best].b + 1e-12 ? k : best), win.i);
    const W = lines[win.i];
    const xs = lines.map((L, k) => (k === win.i || L.a === W.a ? null : (W.b - L.b) / (L.a - W.a))).filter((x) => x != null && x >= 0 && x <= 1 && Math.abs(x - w[i]) > 1e-9);
    for (const dir of [1, -1]) {
      const x = xs.filter((v) => Math.sign(v - w[i]) === dir).sort((p, q) => Math.abs(p - w[i]) - Math.abs(q - w[i]))[0];
      if (x == null) continue;
      const to = leader(Math.min(1, Math.max(0, x + dir * 1e-6)));
      if (to !== win.i) out.push({ criterion: c.name, to: m.options[to].name, from: win.name, weight: x, change: x - w[i] });
    }
  });
  return out.sort((a, b) => Math.abs(a.change) - Math.abs(b.change));
}

export function encode(m) {
  return new URLSearchParams({ m: JSON.stringify([m.criteria.map((c) => [c.name, c.weight]), m.options.map((o) => [o.name, o.scores])]) }).toString();
}

export function decode(s) {
  try {
    const [c, o] = JSON.parse(new URLSearchParams(s).get('m'));
    const m = { criteria: c.map(([name, weight]) => ({ name: String(name), weight: Number(weight) })), options: o.map(([name, scores]) => ({ name: String(name), scores: scores.map(Number) })) };
    if (!m.criteria.length || !m.options.length || m.options.some((x) => x.scores.length !== m.criteria.length)) return null;
    return m;
  } catch {
    return null;
  }
}

const cell = (s) => String(s).replace(/\|/g, '\\|').replace(/\n/g, ' ');
export function markdown(m) {
  const w = norm(m);
  const t = totals(m);
  const head = `| Option | ${m.criteria.map((c, i) => `${cell(c.name)} (${Math.round(w[i] * 1000) / 1000})`).join(' | ')} | Weighted total |`;
  const line = `|${'---|'.repeat(m.criteria.length + 2)}`;
  return [head, line, ...m.options.map((o, i) => `| ${cell(o.name)} | ${o.scores.join(' | ')} | ${t[i].toFixed(2)} |`)].join('\n');
}
