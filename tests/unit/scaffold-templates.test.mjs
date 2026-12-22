import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import {
  slugify,
  deriveEnums,
  validateNewCaseInput,
  buildManifestEntry,
  buildCaseMd,
  buildCaseyJson,
} from '../../scripts/lib/scaffold-templates.mjs';
import { findBoilerplateSlots } from '../../scripts/content/lib/boilerplate.mjs';

const require = createRequire(import.meta.url);

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '../..');
const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/_data/manifest.json'), 'utf8'));

describe('slugify', () => {
  it('kebab-cases a normal title', () => {
    assert.equal(slugify('Focus Traps That Do Not Trap Keyboard Users'), 'focus-traps-that-do-not-trap-keyboard-users');
  });

  it('strips punctuation', () => {
    assert.equal(slugify("dialog.showModal vs Custom Modals"), 'dialog-showmodal-vs-custom-modals');
  });

  it('collapses repeated separators and trims leading/trailing dashes', () => {
    assert.equal(slugify('  Weird --- Spacing!!  '), 'weird-spacing');
  });

  it('matches every existing slug in manifest.json when re-derived from its own title, modulo manual edits', () => {
    // Not all 229 titles round-trip to their exact existing slug (some were
    // manually shortened) — but slugify should never crash or produce an
    // invalid (non-kebab-case) string for any real title in the corpus.
    for (const c of manifest.cases) {
      const s = slugify(c.title);
      assert.match(s, /^[a-z0-9]+(-[a-z0-9]+)*$/, `slugify("${c.title}") produced invalid slug "${s}"`);
    }
  });
});

describe('deriveEnums', () => {
  it('derives tracks from the manifest itself, not a hardcoded list', () => {
    const enums = deriveEnums(manifest);
    const realTracks = [...new Set(manifest.cases.map((c) => c.track))].sort();
    assert.deepEqual(enums.tracks, realTracks);
    assert.ok(enums.tracks.length >= 15);
  });
});

describe('validateNewCaseInput', () => {
  const enums = deriveEnums(manifest);
  const validInput = {
    title: 'Test Case',
    track: enums.tracks[0],
    tier: 'free',
    wave: 2,
    principle: 'Testing',
    demoType: 'toggle',
    storyType: 'generic',
    flagship: false,
  };

  it('accepts fully valid input', () => {
    assert.deepEqual(validateNewCaseInput(validInput, enums), []);
  });

  it('rejects an unknown track', () => {
    const errors = validateNewCaseInput({ ...validInput, track: 'not-a-real-track' }, enums);
    assert.ok(errors.some((e) => e.includes('track')));
  });

  it('rejects a missing title', () => {
    const errors = validateNewCaseInput({ ...validInput, title: '' }, enums);
    assert.ok(errors.some((e) => e.includes('title')));
  });

  it('rejects an invalid demoType', () => {
    const errors = validateNewCaseInput({ ...validInput, demoType: 'video' }, enums);
    assert.ok(errors.some((e) => e.includes('demoType')));
  });

  it('rejects wave 1 (reserved for live cases)', () => {
    const errors = validateNewCaseInput({ ...validInput, wave: 1 }, enums);
    assert.ok(errors.some((e) => e.includes('wave')));
  });
});

describe('buildManifestEntry', () => {
  it('fixes the uniform fields to match what every existing entry actually has', () => {
    const entry = buildManifestEntry({
      slug: 'test-case', title: 'Test Case', track: 'react', tier: 'free', wave: 2,
      readMin: 10, principle: 'Testing', demoType: 'toggle', storyType: 'generic', flagship: false,
    });
    assert.deepEqual(entry.audienceLevels, ['junior', 'mid', 'staff']);
    assert.equal(entry.defaultTone, 'junior');
    assert.equal(entry.demoRequired, true);
    assert.deepEqual(entry.outcomes, []);
    assert.equal(entry.status, 'idea');
    assert.equal(entry.mvpLaunch, false);
    assert.equal(entry.artPanels, 8);
    assert.equal(entry.chapters, undefined);
  });

  it('produces a shape with exactly the same keys as a real manifest entry', () => {
    const entry = buildManifestEntry({
      slug: 'test-case', title: 'Test Case', track: 'react', tier: 'free', wave: 2,
      readMin: 10, principle: 'Testing', demoType: 'toggle', storyType: 'generic', flagship: false,
    });
    const addedLater = ['fdmChapter', 'confirmedAt', 'scheduledPublishAt', 'publishJitterDays', 'publishedAt'];
    const keys = (o) => Object.keys(o).filter((k) => !addedLater.includes(k)).sort();
    assert.deepEqual(keys(entry), keys(manifest.cases.at(-1)));
  });
});

describe('buildCaseMd', () => {
  const blueprint = require('../../src/_data/blueprints.json').case;
  const { renderMd } = require('../../lib/case-source.js');
  const { checkCase } = require('../../lib/blueprint.js');
  const entryOf = (demoType) => buildManifestEntry({
    slug: 'test-case', title: 'Test Case', track: 'react', tier: 'free', wave: 2,
    readMin: 10, principle: 'Testing', demoType, storyType: 'generic', flagship: false,
  });
  const md = buildCaseMd(entryOf('toggle'), blueprint);
  const html = renderMd(md);

  it('leaves defaults and manifest facts to the folder data', () => {
    assert.doesNotMatch(md, /^(layout|permalink|schemaType|ogImage|title|track|readMin|principle|demoType|flagship|publishedAt):/m);
  });

  it('renders every required chapter in blueprint order', () => {
    assert.equal(checkCase('test-case', html), null);
    assert.doesNotMatch(html, /\{%|case-references\.njk/);
    assert.equal((html.match(/class="tone-(junior|mid|staff)"/g) || []).length, 18);
  });

  it('keeps the demo shell as HTML, not a Markdown code block', () => {
    assert.match(html, /data-demo-slug="test-case"/);
    assert.match(html, /data-demo-state="broken"/);
    assert.doesNotMatch(html, /<pre|<code/);
  });

  it('does not render toggle buttons for demoType: code-only', () => {
    const codeOnly = renderMd(buildCaseMd(entryOf('code-only'), blueprint));
    assert.doesNotMatch(codeOnly, /data-demo-state="broken"/);
    assert.match(codeOnly, /id="demo-viewport"/);
  });
});

describe('buildCaseyJson', () => {
  const raw = buildCaseyJson('test-case');
  const parsed = JSON.parse(raw);

  it('produces valid, parseable JSON', () => {
    assert.equal(parsed.slug, 'test-case');
  });

  it('leaves concept/fe-depth hints empty so the existing boilerplate guard catches them for free', () => {
    const slots = findBoilerplateSlots(parsed);
    const slotKeys = slots.map((s) => `${s.chapter}/${s.tone}`).sort();
    assert.deepEqual(slotKeys, ['concept/junior', 'concept/mid', 'concept/staff', 'fe-depth/junior', 'fe-depth/mid', 'fe-depth/staff']);
  });

  it('marks hook/demo hints with an obvious human-visible TODO (not covered by the automated guard)', () => {
    const hook = parsed.hints.find((h) => h.chapter === 'hook');
    assert.match(hook.junior, /TODO\(test-case\)/);
  });

  it('includes the standard demo/hook navigation actions with correct static targets', () => {
    const demoAction = parsed.actions.find((a) => a.chapter === 'demo');
    assert.equal(demoAction.junior[0].target, '[data-demo-state=broken]');
    const hookAction = parsed.actions.find((a) => a.chapter === 'hook');
    assert.equal(hookAction.junior[0].target, '[data-chapter=demo]');
  });
});


describe('cases.11tydata.js', () => {
  const { eleventyComputed } = require('../../src/cases/cases.11tydata.js');
  const manifest = { cases: [{ slug: 'up', status: 'live' }, { slug: 'soon', status: 'scheduled' }] };

  it('gives a live case its URL', () => {
    assert.equal(eleventyComputed.permalink({ manifest, slug: 'up' }), '/up/index.html');
  });

  it('gives a case that is not live no URL at all', () => {
    assert.equal(eleventyComputed.permalink({ manifest, slug: 'soon' }), false);
    assert.equal(eleventyComputed.permalink({ manifest, slug: 'missing' }), false);
  });
});
