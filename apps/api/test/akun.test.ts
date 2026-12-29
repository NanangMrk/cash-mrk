import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { after, test } from 'node:test';

const folder = mkdtempSync(join(tmpdir(), 'cashflow-uji-'));
process.env.DATA_DIR = relative('', folder); // relatif, seperti pemasangan tanpa Docker
await (await import('../src/siapkan-db.ts')).siapkanDb();
const { db } = await import('../src/db.ts');
const server = (await (await import('../src/app.ts')).buatApp()).listen(0);
after(async () => {
  server.close();
  await db.$disconnect();
  rmSync(folder, { recursive: true });
});

async function minta(jalur: string, token?: string, body?: object) {
  const r = await fetch(`http://127.0.0.1:${(server.address() as AddressInfo).port}/api${jalur}`, {
    method: body ? 'POST' : 'GET',
    headers: { 'content-type': 'application/json', ...(token && { authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body),
  });
  return { status: r.status, data: await r.json() };
}
const masuk = async (username: string, password: string) => (await minta('/login', undefined, { username, password })).data.token as string;
const daftar = async (token: string) => (await minta('/anggota', token)).data.anggota as
  { id: string; username: string; active: boolean; perangkat: { id: string; ini: boolean }[] }[];

let admin = '';

test('setup hanya sekali, juga saat dua orang menekan bersamaan', async () => {
  assert.equal((await minta('/health')).data.perluSetup, true);
  assert.equal((await minta('/setup', undefined, { name: 'A', username: 'ayah', password: 'pendek' })).status, 400);
  const isi = (username: string) => ({ name: 'Ayah', username, password: 'sandi-ayah-1' });
  const hasil = await Promise.all([minta('/setup', undefined, isi('ayah')), minta('/setup', undefined, isi('ayah2'))]);
  assert.deepEqual(hasil.map((h) => h.status).sort(), [200, 403]);
  assert.equal(await db.user.count(), 1);
  admin = hasil.find((h) => h.status === 200)!.data.token;
  assert.equal((await minta('/me', admin)).data.user.role, 'admin');
  assert.equal((await minta('/health')).data.perluSetup, false);
});

test('admin menambah anggota, isian buruk ditolak', async () => {
  const ibu = { name: 'Ibu', username: 'Ibu', password: 'sandi-ibu-1', role: 'anggota' };
  assert.equal((await minta('/anggota', admin, ibu)).status, 200);
  assert.match((await minta('/anggota', admin, ibu)).data.pesan, /sudah dipakai/);
  for (const buruk of [{ role: 'raja' }, { username: 'a b' }, { username: 5 }, { password: '1234567' }, { name: ' ' }])
    assert.equal((await minta('/anggota', admin, { ...ibu, username: 'baru', ...buruk })).status, 400, JSON.stringify(buruk));
});

test('anggota ditolak di semua jalur admin, tanpa mengakhiri sesinya', async () => {
  const ibu = await masuk('ibu', 'sandi-ibu-1');
  const id = (await daftar(admin))[0].id;
  assert.equal((await minta('/anggota', ibu)).status, 403);
  for (const jalur of ['/anggota', `/anggota/${id}/password`, `/anggota/${id}/aktif`, `/perangkat/${id}/cabut`]) {
    assert.equal((await minta(jalur, ibu, { active: false, password: 'sandi-jahat-1' })).status, 403, jalur);
    assert.equal((await minta(jalur, undefined, {})).status, 401, jalur);
  }
  assert.equal((await minta('/me', ibu)).status, 200);
});

test('ganti password mengeluarkan perangkat lain saja', async () => {
  const [a, b] = [await masuk('ibu', 'sandi-ibu-1'), await masuk('ibu', 'sandi-ibu-1')];
  assert.equal((await minta('/me/password', a, { lama: 'salah', baru: 'sandi-ibu-2' })).status, 400);
  assert.equal((await minta('/me/password', a, { lama: 'sandi-ibu-1', baru: 'pendek' })).status, 400);
  assert.equal((await minta('/me', b)).status, 200);
  assert.equal((await minta('/me/password', a, { lama: 'sandi-ibu-1', baru: 'sandi-ibu-2' })).status, 200);
  assert.equal((await minta('/me', a)).status, 200);
  assert.equal((await minta('/me', b)).status, 401);
  assert.equal((await minta('/me', admin)).status, 200);
  assert.equal(await masuk('ibu', 'sandi-ibu-1'), undefined);
});

test('cabut satu perangkat, reset password, dan nonaktif', async () => {
  const [a, b] = [await masuk('ibu', 'sandi-ibu-2'), await masuk('ibu', 'sandi-ibu-2')];
  const ibu = (await daftar(admin)).find((u) => u.username === 'ibu')!;
  await minta(`/perangkat/${ibu.perangkat[0].id}/cabut`, admin, {}); // terbaru = b
  assert.deepEqual([(await minta('/me', a)).status, (await minta('/me', b)).status], [200, 401]);

  assert.equal((await minta(`/anggota/${ibu.id}/password`, admin, { password: 'sandi-ibu-3' })).status, 200);
  assert.equal((await minta('/me', a)).status, 401);

  const c = await masuk('ibu', 'sandi-ibu-3');
  await minta(`/anggota/${ibu.id}/aktif`, admin, { active: false });
  assert.equal((await minta('/me', c)).status, 401);
  assert.equal(await masuk('ibu', 'sandi-ibu-3'), undefined);
  await minta(`/anggota/${ibu.id}/aktif`, admin, { active: true });
  assert.equal((await minta('/me', c)).status, 401, 'sesi lama tidak hidup lagi');
  assert.ok(await masuk('ibu', 'sandi-ibu-3'));
});

test('admin tidak bisa menonaktifkan dirinya, dan hash tidak pernah dikirim', async () => {
  const saya = (await daftar(admin)).find((u) => u.perangkat.some((p) => p.ini))!;
  assert.equal((await minta(`/anggota/${saya.id}/aktif`, admin, { active: false })).status, 400);
  assert.equal((await minta(`/anggota/${saya.id}/password`, admin, { password: 'sandi-ayah-9' })).status, 400);
  assert.equal((await minta('/anggota/tidak-ada/aktif', admin, { active: false })).status, 400);
  assert.doesNotMatch(JSON.stringify(await daftar(admin)), /hash/i);
});
