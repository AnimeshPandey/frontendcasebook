import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// RFC 9116: Contact and Expires are required, and Expires should be under a year away.
const text = readFileSync(new URL('../../public/.well-known/security.txt', import.meta.url), 'utf8');
const field = (name) => text.match(new RegExp(`^${name}: (.+)$`, 'm'))?.[1];
const DAY = 24 * 60 * 60 * 1000;

test('security.txt says where to report and is not about to expire', () => {
  assert.match(field('Contact') ?? '', /^https:\/\//);
  assert.equal(field('Canonical'), 'https://frontendcasebook.com/.well-known/security.txt');
  const left = (new Date(field('Expires')) - Date.now()) / DAY;
  assert.ok(left > 30, `security.txt expires in ${Math.floor(left)} days: move Expires forward, less than a year from today`);
  assert.ok(left < 366, 'Expires is more than a year away');
});
