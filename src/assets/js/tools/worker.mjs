import { explain as lighthouse } from './lighthouse.mjs';
import { explain as axe } from './axe.mjs';
import { readLogs } from './logs.mjs';
import { decodeStack } from './stack.mjs';
import { explainHar, stripHar } from './har.mjs';
import { worstCases } from './fixtures.mjs';
import { explainBundle } from './bundle.mjs';
import { readTrace } from './trace.mjs';

const json = (explain) => async (input) => {
  const text = typeof input === 'string' ? input : await input.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch (e) {
    throw new Error(`it is not valid JSON (${e.message}).`);
  }
  return explain(data);
};

const tools = {
  lighthouse: json(lighthouse),
  axe: json(axe),
  logs: readLogs,
  har: json(explainHar),
  fixtures: json(worstCases),
  trace: readTrace,
  bundle: async (input) => explainBundle(typeof input === 'string' ? input : await input.text()),
  harStrip: async ({ data, options }) => {
    const { har, counts } = await json((j) => stripHar(j, options))(data);
    return { text: JSON.stringify(har, null, 2), counts };
  },
  stack: async ({ trace, maps }) => decodeStack({ trace, maps: await Promise.all(maps.map(async (f) => ({ name: f.name, text: await f.text() }))) }),
};

self.onmessage = async ({ data: { tool, input } }) => {
  try {
    self.postMessage({ ok: true, result: await tools[tool](input, (progress) => self.postMessage({ progress })) });
  } catch (e) {
    self.postMessage({ ok: false, error: e.message });
  }
};
