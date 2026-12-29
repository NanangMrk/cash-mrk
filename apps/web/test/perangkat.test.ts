import assert from 'node:assert/strict';
import { test } from 'node:test';
import { namaPerangkat, terakhirAktif } from '../src/perangkat.ts';

test('nama perangkat dari user agent', () => {
  const kasus = {
    'Mozilla/5.0 (Linux; Android 17; SM-S948B Build/CP2A.260605.012; wv) AppleWebKit/537.36': 'SM-S948B · Aplikasi',
    'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 Chrome/150.0 Mobile': 'HP Android · Browser',
    'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36': 'Pixel 8 · Browser',
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)': 'Mac · Browser',
    'Tidak dikenal': 'Perangkat lain · Browser',
  };
  for (const [ua, nama] of Object.entries(kasus)) assert.equal(namaPerangkat(ua), nama);
});

test('terakhir aktif', () => {
  const kini = new Date(2026, 11, 29, 20, 0);
  const pada = (...a: [number, number, number, number, number]) => terakhirAktif(new Date(...a).toISOString(), kini);
  assert.equal(pada(2026, 11, 29, 19, 58), 'Aktif baru saja');
  assert.equal(pada(2026, 11, 29, 8, 5), 'Aktif hari ini, 08.05');
  assert.equal(pada(2026, 11, 28, 8, 5), 'Aktif Sen, 28 Des, 08.05');
  assert.equal(pada(2025, 11, 28, 8, 5), 'Aktif Min, 28 Des 2025, 08.05');
});
