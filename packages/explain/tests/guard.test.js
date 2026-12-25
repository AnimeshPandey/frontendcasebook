import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { rollup } from 'rollup';
import { rolldown } from 'rolldown';
import { bundleGuard } from '../vite.js';
import { matcher } from '../guard.js';
import { explainFile } from '../index.js';

const fx = (p) => new URL(`../../../tests/fixtures/tools/${p}`, import.meta.url).pathname;
const bin = new URL('../bin/explain.js', import.meta.url).pathname;

function project(files) {
  const dir = mkdtempSync(join(tmpdir(), 'guard-'));
  for (const [name, code] of Object.entries(files)) {
    mkdirSync(join(dir, name, '..'), { recursive: true });
    writeFileSync(join(dir, name), code);
  }
  return dir;
}

const APP = {
  'main.js': "import { page } from './admin.js';\nconsole.log(page());\nimport('./lazy.js').then((m) => m.run());\n",
  'admin.js': "import { worker } from './node_modules/fake-mock/index.js';\nexport const page = () => worker('admin');\n",
  'lazy.js': "export const run = () => 'lazy';\n",
  'node_modules/fake-mock/index.js': "export const worker = (x) => `mocked ${x}`;\n",
};

const BUNDLERS = { 'Rollup 5': rollup, 'Rolldown 1.6 (Vite 8)': rolldown };

test('matcher: package names, scoped wildcards and path globs', () => {
  const m = matcher(['msw', '@axe-core/*', '**/__mocks__/**', 'src/dev/**']);
  assert.equal(m('/app/node_modules/.pnpm/msw@2.7.0/node_modules/msw/lib/core.mjs'), 'msw');
  assert.equal(m('/app/node_modules/msw-storybook/index.js'), null);
  assert.equal(m('node_modules/@axe-core/react/dist/index.js'), '@axe-core/*');
  assert.equal(m('/app/src/api/__mocks__/user.ts'), '**/__mocks__/**');
  assert.equal(m('./src/dev/panel.tsx'), 'src/dev/**');
  assert.equal(m('/app/src/devices/list.tsx'), null);
});

for (const [name, bundler] of Object.entries(BUNDLERS)) {
  const build = async (dir, opts) => (await bundler({ input: join(dir, 'main.js'), plugins: [bundleGuard(opts)], logLevel: 'silent' })).generate({ format: 'es' });

  test(`${name}: the plugin fails the build and names the import chain`, async () => {
    const dir = project(APP);
    await assert.rejects(build(dir, { forbid: ['fake-mock'] }), (e) => {
      assert.match(e.message, /fake-mock is in the build \(1 module\)/);
      assert.match(e.message, /Imported through: \S*main\.js → \S*admin\.js → fake-mock\/index\.js/);
      assert.match(e.message, /bundle-analyzer-chunk/);
      return true;
    });
  });

  test(`${name}: the plugin passes a build with nothing forbidden, and ignores what tree-shaking dropped`, async () => {
    const dir = project({ ...APP, 'admin.js': "import { worker } from './node_modules/fake-mock/index.js';\nexport const page = () => 'no mock';\n" });
    const out = await build(dir, { forbid: ['fake-mock'] });
    assert.ok(out.output.length >= 2);
  });

  test(`${name}: the plugin fails when first-load JavaScript is over the gzip budget, and lazy chunks do not count`, async () => {
    const dir = project({ ...APP, 'lazy.js': `export const run = () => '${randomBytes(20000).toString('base64')}';\n` });
    await build(dir, { eagerKb: 5 });
    const heavy = project({ ...APP, 'main.js': `console.log('${randomBytes(20000).toString('base64')}');\n` });
    await assert.rejects(build(heavy, { eagerKb: 5 }), /First page load ships \d+ KB of JavaScript gzipped, over the 5 KB budget/);
  });
}

test('--forbid on a stats file fails with the chain, entry first', () => {
  const r = explainFile(fx('bundle/webpack-stats.json'), { forbid: ['**/locale/**'] });
  const f = r.findings.find((x) => x.id === 'forbidden');
  assert.equal(f.fails, true);
  assert.match(f.items[0], /^Imported through: src\/main\.js → src\/admin\.js → all-locales\/index\.js → all-locales\/locale\/l\d+\.js$/);
  assert.equal(spawnSync(process.execPath, [bin, fx('bundle/webpack-stats.json'), '--forbid', 'no-such-package']).status, 0);
  assert.equal(spawnSync(process.execPath, [bin, fx('bundle/webpack-stats.json'), '--forbid', '**/locale/**']).status, 1);
});

test('--budget-eager counts only the chunks on first page load', () => {
  const eager = (kb) => explainFile(fx('bundle/vite-visualizer.json'), { eagerKb: kb }).findings.find((x) => x.id === 'eager-budget');
  assert.equal(eager(500), undefined);
  assert.match(eager(5).title, /^First page load ships 13 KB of JavaScript gzipped, over the 5 KB budget$/);
});
