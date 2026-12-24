import { ranking, markdown as matrixTable } from './matrix.mjs';

export const BLANK = { num: '', title: '', status: 'proposed', supersededBy: '', date: '', deciders: '', consulted: '', context: '', options: [{ name: 'Keep current', cost: '', effect: '', risk: '', reversibility: '' }, { name: '', cost: '', effect: '', risk: '', reversibility: '' }], matrix: '', decision: '', easier: '', harder: '', next: '', fitness: '', revisit: '' };

const pad = (n) => String(Math.max(0, Math.round(Number(n) || 0))).padStart(4, '0');
const cell = (s) => String(s ?? '').replace(/\|/g, '\\|').replace(/\s*\n\s*/g, ' ').trim();
const or = (s) => String(s ?? '').trim() || '_To be written._';
const one = (s) => String(s ?? '').trim().replace(/\s*\n\s*/g, ' ');

export function toMarkdown(f) {
  const status = f.status === 'superseded' ? `superseded by ADR ${f.supersededBy ? pad(f.supersededBy) : 'NNNN'}` : f.status;
  const opts = f.options.filter((o) => Object.values(o).some((v) => String(v).trim()));
  return [
    `# ADR ${f.num ? pad(f.num) : 'NNNN'}: ${one(f.title) || '<decision in a few words>'}`,
    '',
    `- **Status:** ${status}`,
    `- **Date:** ${f.date || 'YYYY-MM-DD'}`,
    `- **Deciders:** ${one(f.deciders) || '<names or teams>'}`,
    `- **Consulted:** ${one(f.consulted) || '<who reviewed it>'}`,
    '',
    '## Context',
    '',
    or(f.context),
    '',
    '## Options considered',
    '',
    ...(f.matrix ? ['Weighted matrix:', '', f.matrix, ''] : []),
    '| Option | Cost to adopt | Effect on the key metric | Risk | Reversibility |',
    '|--------|---------------|--------------------------|------|---------------|',
    ...opts.map((o) => `| ${[o.name, o.cost, o.effect, o.risk, o.reversibility].map(cell).join(' | ')} |`),
    '',
    '## Decision',
    '',
    or(f.decision),
    '',
    '## Consequences',
    '',
    `- Easier: ${one(f.easier) || '_To be written._'}`,
    `- Harder: ${one(f.harder) || '_To be written._'}`,
    `- Next: ${one(f.next) || '_To be written._'}`,
    '',
    '## Fitness function',
    '',
    or(f.fitness),
    '',
    '## Revisit when',
    '',
    or(f.revisit),
    '',
  ].join('\n');
}

export function check(f) {
  const out = [];
  const named = f.options.filter((o) => String(o.name).trim());
  if (String(f.context).trim() && !/\d/.test(f.context)) out.push({ id: 'context-numbers', text: 'The context has no numbers. Say how big the problem is: a size, a time, a count of teams or users.' });
  if (!String(f.context).trim()) out.push({ id: 'context', text: 'There is no context yet: what forces are at play, and from whose side.' });
  if (named.length < 2) out.push({ id: 'two-options', text: 'Name at least two options, so the record shows what was weighed.' });
  if (!named.some((o) => /\b(keep|current|status quo|do nothing)\b/i.test(o.name))) out.push({ id: 'keep-current', text: 'None of the options is keeping what you have. Add it, so the cost of changing is on the table.' });
  if (!String(f.decision).trim()) out.push({ id: 'decision', text: 'There is no decision yet: the option chosen, the main reason, and what was traded away.' });
  if (!String(f.fitness).trim()) out.push({ id: 'fitness', text: 'There is no fitness function: a check or alert that says when this decision stops holding.' });
  if (!String(f.revisit).trim()) out.push({ id: 'revisit', text: 'Say what change in the world should reopen this: a traffic level, a team count, a browser feature, a price.' });
  if (f.status === 'superseded' && !String(f.supersededBy).trim()) out.push({ id: 'superseded', text: 'A superseded record should name the number of the one that replaces it.' });
  return out;
}

export function fileName(f) {
  const slug = one(f.title).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
  return f.num || slug ? `${[f.num ? pad(f.num) : '', slug].filter(Boolean).join('-')}.md` : 'adr.md';
}

export function fromMatrix(m) {
  const rank = ranking(m);
  return {
    title: rank[0].name,
    options: rank.map((r) => ({ name: r.name, cost: '', effect: `weighted score ${r.total.toFixed(2)}`, risk: '', reversibility: '' })),
    matrix: matrixTable(m),
  };
}
