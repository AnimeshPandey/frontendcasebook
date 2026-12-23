import { explain as lighthouse } from './lighthouse.mjs';
import { explain as axe } from './axe.mjs';

const tools = { lighthouse, axe };

self.onmessage = async ({ data: { tool, input } }) => {
  try {
    const text = typeof input === 'string' ? input : await input.text();
    let json;
    try {
      json = JSON.parse(text);
    } catch (e) {
      throw new Error(`it is not valid JSON (${e.message}).`);
    }
    self.postMessage({ ok: true, result: tools[tool](json) });
  } catch (e) {
    self.postMessage({ ok: false, error: e.message });
  }
};
