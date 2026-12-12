const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'min-height:40px;padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const ALPHABET = ['a', 'b', 'c', ' ', ',', '"'];
const RUNS = 1000;

const broken = {
  toLine: (row) => row.join(','),
  parse: (line) => line.split(','),
};

const fixed = {
  toLine: (row) => row.map((f) => (/[",\n]/.test(f) ? `"${f.replace(/"/g, '""')}"` : f)).join(','),
  parse(line) {
    const out = [];
    let field = '';
    let quoted = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (quoted) {
        if (ch === '"' && line[i + 1] === '"') { field += '"'; i++; } else if (ch === '"') quoted = false; else field += ch;
      } else if (ch === '"') quoted = true;
      else if (ch === ',') { out.push(field); field = ''; } else field += ch;
    }
    out.push(field);
    return out;
  },
};

function seeded(seed) {
  return () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
const holds = (impl, row) => same(impl.parse(impl.toLine(row)), row);

function randomRow(rand) {
  const cells = 1 + Math.floor(rand() * 4);
  return Array.from({ length: cells }, () => Array.from({ length: Math.floor(rand() * 5) }, () => ALPHABET[Math.floor(rand() * ALPHABET.length)]).join(''));
}

function shrink(impl, row) {
  let best = row;
  let progress = true;
  while (progress) {
    progress = false;
    const candidates = [];
    for (let i = 0; i < best.length; i++) if (best.length > 1) candidates.push(best.filter((_, k) => k !== i));
    for (let i = 0; i < best.length; i++) {
      for (let c = 0; c < best[i].length; c++) {
        candidates.push(best.map((f, k) => (k === i ? f.slice(0, c) + f.slice(c + 1) : f)));
        if (best[i][c] !== 'a' && /[a-z ]/.test(best[i][c])) candidates.push(best.map((f, k) => (k === i ? f.slice(0, c) + 'a' + f.slice(c + 1) : f)));
      }
    }
    const next = candidates.find((r) => !holds(impl, r));
    if (next) { best = next; progress = true; }
  }
  return best;
}

const show = (row) => JSON.stringify(row).replace(/&/g, '&amp;').replace(/</g, '&lt;');

function check(impl) {
  const rand = seeded(15);
  for (let run = 1; run <= RUNS; run++) {
    const row = randomRow(rand);
    if (!holds(impl, row)) {
      const small = shrink(impl, row);
      return { run, row, small, got: impl.parse(impl.toLine(small)) };
    }
  }
  return null;
}

export function initDemo(root) {
  const host = root.querySelector('[data-runner]');
  host.innerHTML = `
    <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:12px;">
      <button type="button" data-run style="${BTN}font-weight:600;">Run 1,000 random rows against both</button>
    </div>
    <div data-out role="status" style="margin-top:10px;font-size:12.5px;line-height:1.6;color:var(--casebook-ink);word-break:break-word;"></div>`;

  host.querySelector('[data-run]').addEventListener('click', () => {
    const examples = [['a', 'b'], ['lamp', 'desk']].every((r) => holds(broken, r));
    const lines = [`Example tests on the split version (<code>["a","b"]</code>, <code>["lamp","desk"]</code>): <strong style="color:${OK};">${examples ? 'pass' : 'fail'}</strong>`];
    for (const [name, impl] of [['Split on commas', broken], ['RFC 4180 quoting', fixed]]) {
      const fail = check(impl);
      lines.push(fail
        ? `${name}: <strong style="color:${BAD};">failed on run ${fail.run}</strong> with <code>${show(fail.row)}</code>. Shrunk to <code>${show(fail.small)}</code>, which came back as <code>${show(fail.got)}</code>.`
        : `${name}: <strong style="color:${OK};">${RUNS.toLocaleString('en')} runs passed</strong>.`);
    }
    host.querySelector('[data-out]').innerHTML = lines.map((l) => `<p style="margin:0 0 6px;">${l}</p>`).join('');
  });
}
