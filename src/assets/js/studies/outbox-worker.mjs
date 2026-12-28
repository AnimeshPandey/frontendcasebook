import { checks, load } from './outbox-checks.mjs';

onmessage = async ({ data }) => {
  let createOutbox;
  try {
    createOutbox = load(data);
  } catch (e) {
    postMessage({ error: `Could not read the code: ${e.message}` });
    return;
  }
  const results = [];
  for (const c of checks) results.push({ name: c.name, ok: await c.passes(createOutbox) });
  postMessage({ results });
};
