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
