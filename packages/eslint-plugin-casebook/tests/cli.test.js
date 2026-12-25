import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, mkdirSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const BIN = new URL('../bin/casebook-lint.js', import.meta.url).pathname;

function project(files) {
  const dir = mkdtempSync(path.join(tmpdir(), 'casebook-lint-'));
  for (const [name, code] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(dir, name)), { recursive: true });
    writeFileSync(path.join(dir, name), code);
  }
  return dir;
}

const run = (cwd, args = [], env = {}) => spawnSync(process.execPath, [BIN, ...args], { cwd, encoding: 'utf8', env: { ...process.env, GITHUB_ACTIONS: '', ...env } });

const faulty = {
  'src/Login.jsx': "export function save(t) {\n  localStorage.setItem('token', t);\n}\n",
  'src/app.css': '.page { height: 100vh; }\n',
  'node_modules/dep/index.js': "localStorage.setItem('token', 'x');\n",
};

test('reports each fault with its file, line and case link, and fails', () => {
  const r = run(project(faulty), ['src']);
  assert.equal(r.status, 1);
  assert.match(r.stdout, /^src\/Login\.jsx:2:3 .+https:\/\/frontendcasebook\.com\/oauth-pkce-spa-session\/ \(@frontendcasebook\/no-token-in-local-storage\)$/m);
  assert.match(r.stdout, /^src\/app\.css:1:9 .+https:\/\/frontendcasebook\.com\/viewport-units-mobile\/.* \(@frontendcasebook\/no-100vh\)$/m);
  assert.match(r.stdout, /^2 faults in 2 files\.$/m);
});

test('skips node_modules when given the whole project', () => {
  const r = run(project(faulty));
  assert.equal(r.status, 1);
  assert.doesNotMatch(r.stdout, /node_modules/);
  assert.match(r.stdout, /^2 faults in 2 files\.$/m);
});

test('on GitHub Actions it writes annotations the pull request shows on each line', () => {
  const r = run(project(faulty), ['src'], { GITHUB_ACTIONS: 'true' });
  assert.equal(r.status, 1);
  assert.match(r.stdout, /^::warning file=src\/Login\.jsx,line=2,col=3,title=@frontendcasebook\/no-token-in-local-storage::.+oauth-pkce-spa-session/m);
  assert.match(r.stdout, /^::warning file=src\/app\.css,line=1,col=9,title=@frontendcasebook\/no-100vh::/m);
});

test('clean code passes', () => {
  const r = run(project({ 'a.js': "sessionStorage.setItem('theme', 'dark');\n", 'a.css': '.a { height: 100dvh; }\n' }));
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /^No Casebook faults in 2 files\.$/m);
});

test('skips a file outside the folder it runs from, without counting it as a fault', () => {
  const outside = path.join(project(faulty), 'src/Login.jsx');
  const r = run(project({ 'a.js': "sessionStorage.setItem('theme', 'dark');\n" }), [outside, 'a.js']);
  assert.equal(r.status, 0, r.stdout);
  assert.doesNotMatch(r.stdout, /undefined|ignored/);
  assert.match(r.stdout, /^No Casebook faults in 1 file\.$/m);
});

test('runs the ESLint rules in a project that has ESLint but no Stylelint', () => {
  const pkg = new URL('..', import.meta.url).pathname;
  const dir = project({ 'src/Login.jsx': faulty['src/Login.jsx'] });
  const copy = path.join(dir, 'node_modules/@frontendcasebook/eslint-plugin');
  cpSync(pkg, copy, { recursive: true, filter: (src) => !src.includes(`${path.sep}node_modules`) && !src.includes(`${path.sep}tests`) });
  symlinkSync(path.join(pkg, 'node_modules/eslint'), path.join(dir, 'node_modules/eslint'));
  const r = spawnSync(process.execPath, [path.join(copy, 'bin/casebook-lint.js'), 'src'], { cwd: dir, encoding: 'utf8', env: { ...process.env, GITHUB_ACTIONS: '' } });
  assert.equal(r.status, 1, r.stderr);
  assert.match(r.stdout, /no-token-in-local-storage/);
  assert.match(r.stdout, /^1 fault in 1 file\.$/m);
});
