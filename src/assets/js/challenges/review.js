const LEVEL = { junior: 'junior', mid: 'mid-level', staff: 'staff' };

export function reviewPrompt({ title, review, level, stage, files, starter, outcomes, tests }) {
  const changed = Object.keys(files).filter((name) => files[name] !== starter[name]);
  const failed = outcomes.filter((o) => !o.pass).map((o) => {
    const { name } = tests.find((t) => t.id === o.id);
    return `- ${name}. ${o.what}: expected ${JSON.stringify(o.expected)}, got ${JSON.stringify(o.actual)}`;
  });
  const fence = (name) => `### ${name}\n\n\`\`\`${name.split('.').pop()}\n${files[name].trim()}\n\`\`\``;
  return [
    `Review my answer to a frontend coding challenge, "${title}". I am aiming for ${LEVEL[level]} level.`,
    'Ask me questions about my choices first, one at a time, and wait for my answers. Suggest changes only after that. Do not write the solution for me.',
    `## The brief\n\n${review.brief}`,
    `## The stages I have seen\n\n${review.stages.slice(0, stage).map((s, i) => `${i + 1}. ${s}`).join('\n')}`,
    `## What good looks like\n\n${review.rubric.map((r) => `- ${r.area}: ${r[level]}`).join('\n')}`,
    `## My code\n\n${changed.length ? changed.map(fence).join('\n\n') : 'I have not changed the starter code yet.'}`,
    `## Tests that fail\n\n${!outcomes.length ? 'I have not run them yet.' : failed.length ? failed.join('\n') : `None. All ${outcomes.length} pass.`}`,
  ].join('\n\n');
}

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

export function replaySummary(runs, tests) {
  if (!runs.length) return '';
  const spent = new Map();
  runs.forEach((r, i) => { if (i) spent.set(r.stage, (spent.get(r.stage) ?? 0) + r.at - runs[i - 1].at); });
  const failed = new Map();
  for (const r of runs) for (const t of tests) if (t.stage <= r.stage && !r.passed.includes(t.id)) failed.set(t.id, (failed.get(t.id) ?? 0) + 1);
  const took = runs.at(-1).at - runs[0].at;
  const [stage, ms] = [...spent].sort((a, b) => b[1] - a[1])[0] ?? [];
  const [id, times] = [...failed].sort((a, b) => b[1] - a[1])[0] ?? [];
  return [
    runs.length === 1 ? '1 run.' : `${plural(runs.length, 'run')} ${took < 60_000 ? 'within a minute' : `over ${plural(Math.round(took / 60_000), 'minute')}`}.`,
    spent.size > 1 && Math.round(ms / 60_000) ? `Stage ${stage} took ${Math.round(ms / 60_000)} of them.` : '',
    id ? `\u201c${tests.find((t) => t.id === id).name}\u201d failed ${plural(times, 'time')}.` : '',
  ].filter(Boolean).join(' ');
}

const LCS_CELLS = 1e6;

export function lineDiff(before, after) {
  const lines = (text) => (text === '' ? [] : text.split('\n'));
  const a = lines(before);
  const b = lines(after);
  let head = 0;
  while (head < a.length && head < b.length && a[head] === b[head]) head += 1;
  let tail = 0;
  while (tail < a.length - head && tail < b.length - head && a[a.length - 1 - tail] === b[b.length - 1 - tail]) tail += 1;
  const x = a.slice(head, a.length - tail);
  const y = b.slice(head, b.length - tail);
  const same = (text) => ({ text, kind: 'same' });
  const middle = [];
  if (x.length * y.length > LCS_CELLS) {
    middle.push(...x.map((text) => ({ text, kind: 'removed' })), ...y.map((text) => ({ text, kind: 'added' })));
  } else {
    const w = y.length + 1;
    const t = new Uint32Array((x.length + 1) * w);
    for (let i = x.length - 1; i >= 0; i -= 1) {
      for (let j = y.length - 1; j >= 0; j -= 1) t[i * w + j] = x[i] === y[j] ? t[(i + 1) * w + j + 1] + 1 : Math.max(t[(i + 1) * w + j], t[i * w + j + 1]);
    }
    let i = 0;
    let j = 0;
    while (i < x.length || j < y.length) {
      if (i < x.length && j < y.length && x[i] === y[j]) { middle.push(same(x[i])); i += 1; j += 1; }
      else if (i < x.length && (j === y.length || t[(i + 1) * w + j] >= t[i * w + j + 1])) { middle.push({ text: x[i], kind: 'removed' }); i += 1; }
      else { middle.push({ text: y[j], kind: 'added' }); j += 1; }
    }
  }
  return [...a.slice(0, head).map(same), ...middle, ...a.slice(a.length - tail).map(same)];
}
