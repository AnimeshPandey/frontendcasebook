import { Actor, log } from 'apify';
import { chromium } from 'playwright';
import { scan, worstCase, WIDTHS, VARIANTS } from '@frontendcasebook/layout-lint';

// Apify charges this built-in event for each item in the default dataset: one item per page checked.
const PER_ITEM = 'apify-default-dataset-item';

await Actor.init();
const input = (await Actor.getInput().catch(() => null)) ?? {};
const urls = (input.startUrls ?? []).map((u) => (typeof u === 'string' ? u : u?.url)).filter(Boolean);
const widths = input.widths?.length ? input.widths.map(Number) : WIDTHS;
const glob = input.worstCaseUrl?.trim();
const variants = !glob ? [null] : input.variants?.length ? input.variants : VARIANTS;

const bad = [
  !urls.length && 'Add at least one page to "Pages".',
  ...urls.filter((u) => !/^https?:\/\//i.test(u)).map((u) => `"${u}" is not an http or https address.`),
  widths.some((w) => !Number.isInteger(w) || w < 200 || w > 4000) && 'Widths must be whole numbers from 200 to 4000.',
  ...variants.filter((v) => v && !VARIANTS.includes(v)).map((v) => `No worst case called "${v}". Use: ${VARIANTS.join(', ')}.`),
].filter(Boolean);
if (bad.length) await Actor.fail(bad.join(' '));

const browser = await chromium.launch();
const failed = [];
let checked = 0;
let faults = 0;
run: for (const url of urls) {
  for (const variant of variants) {
    if (Actor.getChargingManager().calculateMaxEventChargeCountWithinLimit(PER_ITEM) <= 0) {
      log.warning('Stopped: the next page would pass the maximum cost you set for this run.');
      break run;
    }
    const page = await browser.newPage();
    try {
      if (variant) await worstCase(page, glob, variant);
      await page.goto(url, { waitUntil: 'load', timeout: 45000 });
      // Store terms forbid links off the platform, so the Casebook case links are dropped.
      const findings = (await scan(page, { widths })).map(({ case: _, ...f }) => f);
      await Actor.pushData({ url, variant, widths, faults: findings.length, findings });
      checked++;
      faults += findings.length;
      log.info(`${url}${variant ? `, worst case: ${variant}` : ''}: ${findings.length ? `${findings.length} layout faults` : 'no layout faults'}.`);
    } catch (e) {
      failed.push({ url, variant, error: e.message.split('\n')[0] });
      log.error(`${url}: ${e.message.split('\n')[0]}`);
    } finally {
      await page.close();
    }
  }
}
await browser.close();
// Failed pages go to the key-value store, not the dataset, so they are not charged.
if (failed.length) await Actor.setValue('FAILED', failed);
await Actor.setStatusMessage(`${checked} pages checked, ${faults} layout faults${failed.length ? `, ${failed.length} pages failed to load (see FAILED)` : ''}.`);
await Actor.exit();
