import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const versi = (p: string) => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8')).version;
test('versi web/APK sama dengan versi server, dan bagiannya muat di versionCode', () => {
  assert.equal(versi('../package.json'), versi('../../api/package.json'));
  assert.match(versi('../package.json'), /^\d+\.\d{1,2}\.\d{1,2}$/);
});
