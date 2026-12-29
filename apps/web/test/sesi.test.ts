import assert from 'node:assert/strict';
import { test } from 'node:test';
import { sesiBerakhir } from '../src/api.ts';

test('hanya 401 dari server yang sama yang mengakhiri sesi', () => {
  assert.equal(sesiBerakhir(401, { error: 'sesi_berakhir', serverId: 'a' }, 'a'), true);
  assert.equal(sesiBerakhir(401, { serverId: 'b' }, 'a'), false);
  assert.equal(sesiBerakhir(401, '<html>login WiFi</html>', 'a'), false);
  assert.equal(sesiBerakhir(401, null, 'a'), false);
  for (const s of [200, 403, 404, 500, 502, 503]) assert.equal(sesiBerakhir(s, { serverId: 'a' }, 'a'), false);
});
