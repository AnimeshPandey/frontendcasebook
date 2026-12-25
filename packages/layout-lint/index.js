import { readFileSync } from 'node:fs';
import { probe, explainOverflow } from './lib/overflow.mjs';
import { WHY } from './lib/overflow-detective.mjs';
import { worstCases } from './lib/fixtures.mjs';

const CASES = JSON.parse(readFileSync(new URL('./lib/cases.json', import.meta.url), 'utf8'));
const caseUrl = (slug) => (slug ? `https://frontendcasebook.com/${slug}/` : null);
export const WIDTHS = [320, 375, 768, 1440];
export const VARIANTS = worstCases({ name: 'x', items: [{ id: 'a' }] }).map((v) => v.name);

export async function settle(page, { timeout = 10000, quiet = 3, every = 150 } = {}) {
  await page.waitForLoadState('load');
  const end = Date.now() + timeout;
  let last = '';
  let same = 0;
  while (Date.now() < end) {
    const now = await page.evaluate(() => {
      const d = document.documentElement;
      const busy = document.querySelector('[aria-busy="true"]') ? 'busy' : '';
      return `${d.scrollWidth}x${d.scrollHeight}:${document.getElementsByTagName('*').length}${busy}`;
    });
    if (now === last && !now.endsWith('busy')) {
      if (++same >= quiet) return;
    } else {
      same = 0;
      last = now;
    }
    await page.waitForTimeout(every);
  }
  throw new Error(`the page never settled in ${timeout} ms: its size or element count kept changing, or an element stayed aria-busy.`);
}

export async function scan(page, { widths = WIDTHS, height = 900, settleOptions } = {}) {
  const findings = [];
  for (const width of widths) {
    await page.setViewportSize({ width, height });
    await settle(page, settleOptions);
    const { scroll, culprits, cut } = explainOverflow(await page.evaluate(probe, {}));
    for (const c of culprits.slice(0, 10)) {
      const where = scroll ? `the page scrolls ${scroll}px sideways` : 'content is cut off at the edge';
      findings.push({ id: c.causes[0], width, path: c.path, past: c.past, causes: c.causes, message: `At ${width}px ${where}: ${c.path} is ${c.past}px past the edge. ${c.causes.map((k) => WHY[k]).join(' ')}`, case: caseUrl(CASES[c.causes[0]]) });
    }
    for (const c of cut) {
      findings.push({ id: 'cut', width, path: c.path, hidden: c.hidden, message: `At ${width}px ${c.path} hides ${c.hidden}px of text with overflow: hidden and no ellipsis.`, case: caseUrl(CASES.cut) });
    }
  }
  return findings;
}

export async function worstCase(page, url, variant) {
  if (!VARIANTS.includes(variant)) throw new Error(`no variant "${variant}". Use one of: ${VARIANTS.join(', ')}.`);
  await page.route(url, async (route) => {
    const res = await route.fetch();
    let json;
    try {
      json = await res.json();
    } catch {
      return route.fulfill({ response: res });
    }
    if (!json || typeof json !== 'object') return route.fulfill({ response: res });
    return route.fulfill({ response: res, json: worstCases(json).find((v) => v.name === variant).data });
  });
}

export async function storybookStories(base, { only } = {}) {
  const url = new URL('index.json', base.endsWith('/') ? base : `${base}/`);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url} returned ${res.status}. layout-lint reads the index that Storybook 7 and later serve.`);
  const words = (only ?? []).map((w) => w.toLowerCase());
  return Object.values((await res.json()).entries ?? {})
    .filter((e) => e.type === 'story' && (!words.length || words.some((w) => e.id.includes(w))))
    .map((e) => ({ id: e.id, name: `${e.title} / ${e.name}`, url: new URL(`iframe.html?id=${encodeURIComponent(e.id)}&viewMode=story`, url).href }));
}

const shown = () => /\bsb-show-(main|errordisplay|nopreview)\b/.test(document.body.className) && !/\bsb-show-preparing-/.test(document.body.className);
const renderError = () => document.body.classList.contains('sb-show-errordisplay') && (document.querySelector('#error-message')?.textContent.trim() || 'the story threw while rendering');

export async function openStory(page, story, variant) {
  await page.goto(story.url, { waitUntil: 'load' });
  await page.waitForFunction(shown);
  let error = await page.evaluate(renderError);
  if (!error && variant) {
    const args = await page.evaluate((id) => globalThis.__STORYBOOK_PREVIEW__.storyStoreValue.args.get(id), story.id);
    const next = worstCases(args).find((v) => v.name === variant).data;
    const updatedArgs = Object.fromEntries(Object.entries(next).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(args[k])));
    await page.evaluate(({ id, updatedArgs }) => new Promise((done) => {
      const channel = globalThis.__STORYBOOK_ADDONS_CHANNEL__;
      const finish = () => { channel.off('storyRendered', finish); channel.off('storyErrored', finish); channel.off('storyThrewException', finish); done(); };
      for (const e of ['storyRendered', 'storyErrored', 'storyThrewException']) channel.on(e, finish);
      setTimeout(finish, 5000);
      channel.emit('updateStoryArgs', { storyId: id, updatedArgs });
    }), { id: story.id, updatedArgs });
    error = await page.evaluate(renderError);
  }
  if (error) throw new Error(`${story.name}${variant ? `, worst case ${variant}` : ''} did not render: ${error.split('\n')[0]}`);
}

export async function expectNoLayoutFaults(page, opts) {
  const found = await scan(page, opts);
  if (found.length) throw new Error(`${found.length} layout ${found.length === 1 ? 'fault' : 'faults'}:\n${found.map((f) => `- ${f.message}${f.case ? ` ${f.case}` : ''}`).join('\n')}`);
}
