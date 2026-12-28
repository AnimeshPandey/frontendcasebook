onmessage = async ({ data: { name, code } }) => {
  const { checks, load } = await import(`./${name}-checks.mjs`);
  let subject;
  try {
    subject = load(code);
  } catch (e) {
    postMessage({ error: `Could not read the code: ${e.message}` });
    return;
  }
  const results = [];
  for (const c of checks) results.push({ name: c.name, ok: await c.passes(subject) });
  postMessage({ results });
};
