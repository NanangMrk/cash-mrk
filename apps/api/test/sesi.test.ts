import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import Database from 'better-sqlite3';

const folder = mkdtempSync(join(tmpdir(), 'cashflow-uji-'));
process.env.DATA_DIR = folder;
const { siapkanDb, backup } = await import('../src/siapkan-db.ts');
await siapkanDb();
const { db } = await import('../src/db.ts');
const { buatApp } = await import('../src/app.ts');
const { hashPassword } = await import('../src/rahasia.ts');


const user = await db.user.create({
  data: { username: 'uji', name: 'Uji', role: 'admin', passwordHash: await hashPassword('sandi-uji-1') },
});
let server = (await buatApp()).listen(0);
const minta = (jalur: string, opsi: { token?: string; body?: object; method?: string } = {}) =>
  fetch(`http://127.0.0.1:${(server.address() as AddressInfo).port}/api${jalur}`, {
    method: opsi.method ?? (opsi.body ? 'POST' : 'GET'),
    headers: { 'content-type': 'application/json', ...(opsi.token && { authorization: `Bearer ${opsi.token}` }) },
    body: opsi.body && JSON.stringify(opsi.body),
  });
const masuk = async () =>
  (await (await minta('/login', { body: { username: ' UJI ', password: 'sandi-uji-1' } })).json() as { token: string }).token;

after(async () => {
  server.close();
  await db.$disconnect();
  rmSync(folder, { recursive: true });
});

test('sesi bertahan setelah server menyala ulang, dan perangkat lama tetap sah', async () => {
  const token = await masuk();
  await db.device.updateMany({ data: { createdAt: new Date(0), lastActiveAt: new Date(0) } });
  const id = (await (await minta('/health')).json()).serverId;
  server.close();
  server = (await buatApp()).listen(0);
  assert.equal((await (await minta('/health')).json()).serverId, id);
  assert.equal((await minta('/me', { token })).status, 200);
});

test('server hanya menyimpan hash token', async () => {
  const token = await masuk();
  assert.equal(await db.device.count({ where: { tokenHash: token } }), 0);
});

test('Keluar hanya mengakhiri perangkat itu, dan 401 membawa ID server', async () => {
  const [a, b] = [await masuk(), await masuk()];
  assert.equal((await minta('/logout', { token: a, method: 'POST' })).status, 200);
  const r = await minta('/me', { token: a });
  assert.equal(r.status, 401);
  assert.equal((await r.json()).serverId, (await (await minta('/health')).json()).serverId);
  assert.equal((await minta('/me', { token: b })).status, 200);
});

test('akun nonaktif mengakhiri sesi', async () => {
  const token = await masuk();
  await db.user.update({ where: { id: user.id }, data: { active: false } });
  assert.equal((await minta('/me', { token })).status, 401);
  await db.user.update({ where: { id: user.id }, data: { active: true } });
});

test('isian aneh ditolak, percobaan login dibatasi', async () => {
  assert.equal((await minta('/login', { body: { username: { a: 1 }, password: 'x' } })).status, 400);
  const kode = [];
  for (let i = 0; i < 11; i++) kode.push((await minta('/login', { body: { username: 'tebak', password: 'salah' } })).status);
  assert.deepEqual(kode, [...Array(10).fill(401), 429]);
});

test('WAL aktif dan backup memuat data yang masih di WAL', async () => {
  await db.setting.create({ data: { key: 'uji', value: 'baru' } });
  const hasil = new Database(await backup('uji.db'), { readonly: true });
  assert.equal(hasil.prepare("SELECT value FROM settings WHERE key = 'uji'").pluck().get(), 'baru');
  hasil.close();
  const asli = new Database(join(folder, 'cashflow.db'), { readonly: true });
  assert.equal(asli.pragma('journal_mode', { simple: true }), 'wal');
  asli.close();
});

test('halaman web tidak menutupi API, dan aset yang hilang tidak dijawab dengan halaman', async () => {
  const alamat = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const api = await fetch(`${alamat}/api/tidak-ada`);
  assert.deepEqual([api.status, await api.json()], [404, { error: 'tidak_ada' }]);
  assert.equal((await fetch(`${alamat}/assets/tidak-ada.js`)).status, 404);
  assert.doesNotMatch(await (await fetch(`${alamat}/..%2f..%2fapi%2fpackage.json`)).text(), /"name": "api"/);
});
