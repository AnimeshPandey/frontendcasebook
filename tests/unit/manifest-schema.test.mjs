import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const schema = JSON.parse(readFileSync(new URL('../../docs/manifest.schema.json', import.meta.url)));
const manifest = JSON.parse(readFileSync(new URL('../../src/_data/manifest.json', import.meta.url)));
const item = schema.properties.cases.items;

// ponytail: checks keys, required fields and enums only; swap in ajv if the schema grows rules.
test('every manifest case fits docs/manifest.schema.json', () => {
  for (const key of schema.required) assert.ok(key in manifest, `manifest is missing ${key}`);
  for (const c of manifest.cases) {
    for (const key of item.required || []) assert.ok(key in c, `${c.slug}: missing ${key}`);
    for (const [key, value] of Object.entries(c)) {
      const prop = item.properties[key];
      assert.ok(prop, `${c.slug}: "${key}" is not in the schema`);
      if (prop.enum) assert.ok(prop.enum.includes(value), `${c.slug}: ${key} "${value}" is not one of ${prop.enum}`);
    }
  }
});
