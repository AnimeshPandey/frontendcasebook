import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'module';
import path from 'path';
import { fileURLToPath } from 'url';

const require = createRequire(import.meta.url);
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '../..');
const { keepAsset } = require(path.join(ROOT, 'lib/live-voice.js'));
const manifest = require(path.join(ROOT, 'src/_data/manifest.json'));

describe('keepAsset, the filter on the src/assets passthrough', () => {
  const live = manifest.cases.find((c) => c.status === 'live').slug;
  const scheduled = manifest.cases.find((c) => c.status === 'scheduled')?.slug;

  it('copies a live case\'s voice folder and files', () => {
    assert.equal(keepAsset(`casey/voice/${live}`), true);
    assert.equal(keepAsset(`casey/voice/${live}/hook-junior.mp3`), true);
  });

  it('leaves out a case that is not live, and a folder for no case at all', () => {
    if (scheduled) {
      assert.equal(keepAsset(`casey/voice/${scheduled}`), false);
      assert.equal(keepAsset(`casey/voice/${scheduled}/hook-junior.mp3`), false);
    }
    assert.equal(keepAsset('casey/voice/not-a-case-xyz/hook-junior.mp3'), false);
  });

  it('copies everything outside the voice folders', () => {
    for (const p of ['', 'casey', 'casey/voice', 'casey/hub/casey-companion-hero.webp', 'js/casey-voice.js', `img/${scheduled || live}.png`]) {
      assert.equal(keepAsset(p), true, p);
    }
  });
});
