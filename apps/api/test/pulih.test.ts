import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import Database from 'better-sqlite3';

const folder = mkdtempSync(join(tmpdir(), 'cashflow-uji-'));
process.env.DATA_DIR = folder;
await (await import('../src/siapkan-db.ts')).siapkanDb();
const { db } = await import('../src/db.ts');
const { buatAkun } = await import('../src/akun.ts');
const server = (await (await import('../src/app.ts')).buatApp()).listen(0);
after(async () => { server.close(); await db.$disconnect(); rmSync(folder, { recursive: true }); });

const alamat = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/`;
const minta = async (jalur: string, token?: string, body?: object) => fetch(alamat + jalur, {
  method: body ? 'POST' : 'GET', headers: { 'content-type': 'application/json', ...(token && { authorization: `Bearer ${token}` }) }, body: body && JSON.stringify(body),
});
const masuk = async (username: string) => (await (await minta('login', undefined, { username, password: 'sandi-uji-1' })).json()).token as string;
const akun = async (username: string, role: string) => { await buatAkun({ name: username, username, role, password: 'sandi-uji-1' }); return masuk(username); };
const [admin, ibu] = [await akun('ayah', 'admin'), await akun('ibu', 'anggota')];
const foto = join(folder, 'nota', 'a.jpg');
mkdirSync(join(folder, 'nota'), { recursive: true });
writeFileSync(foto, 'isi a');
const namaAkun = async () => (await db.user.findMany({ orderBy: { username: 'asc' } })).map((u) => u.username);
const hari = (await (await minta('backup', admin, {})).json()).hariIni as string;

async function unggah(isi: Buffer, token = admin) {
  for (let mulai = 0; mulai < isi.length; mulai += 50_000) {
    const r = await minta('backup/unggah', token, { mulai, isi: isi.subarray(mulai, mulai + 50_000).toString('base64') });
    if (r.status !== 200) return r;
  }
  return minta('backup/pulihkan', token, { dari: 'unggahan' });
}
async function unduh() {
  const { tiket } = await (await minta(`backup/${hari}/unduh`, admin, {})).json();
  return fetch(`${alamat}backup/unduh/${tiket}`);
}
/** Mengubah isi berkas unduhan, seolah-olah dari tempat lain. */
function ubahan(isi: Buffer, sql: string) {
  const berkas = join(folder, 'ubahan.db');
  writeFileSync(berkas, isi);
  const x = new Database(berkas);
  x.exec(sql);
  x.close();
  const hasil = readFileSync(berkas);
  rmSync(berkas);
  return hasil;
}
let berkas: Buffer;

test('hanya admin, dan alamat unduhan yang salah ditolak', async () => {
  for (const jalur of [`backup/${hari}/unduh`, 'backup/unggah', 'backup/pulihkan'])
    assert.deepEqual([(await minta(jalur, undefined, {})).status, (await minta(jalur, ibu, {})).status], [401, 403], jalur);
  assert.equal((await minta('backup/unduh/tebakan')).status, 404);
  for (const dari of ['../../cashflow.db', '2020-01-01', 'sebelum', 'unggahan', undefined]) assert.equal((await minta('backup/pulihkan', admin, { dari })).status, 400);
  assert.equal((await minta('backup/2020-01-01/unduh', admin, {})).status, 400);
});

test('unduhan memuat database dan foto', async () => {
  const r = await unduh();
  assert.match(r.headers.get('content-disposition')!, new RegExp(`cash-mrk-${hari}\\.db`));
  berkas = Buffer.from(await r.arrayBuffer());
  writeFileSync(join(folder, 'cek.db'), berkas);
  const x = new Database(join(folder, 'cek.db'));
  assert.deepEqual(x.prepare('SELECT nama, CAST(isi AS TEXT) AS isi FROM foto_backup').all(), [{ nama: 'a.jpg', isi: 'isi a' }]);
  assert.equal(x.pragma('integrity_check', { simple: true }), 'ok');
  x.close();
  rmSync(join(folder, 'cek.db'));
});

test('pulihkan per tanggal selagi server menyala: yang sedang masuk tetap masuk, yang dikeluarkan tidak hidup lagi, dan bisa dibatalkan', async () => {
  await akun('kakak', 'anggota');
  const baru = await masuk('ayah'); // masuk setelah backup dibuat
  await db.device.updateMany({ where: { user: { username: 'ibu' } }, data: { revokedAt: new Date() } });
  const hasil = await (await minta('backup/pulihkan', baru, { dari: hari })).json();
  assert.equal(hasil.tetapMasuk, true);
  assert.deepEqual([await namaAkun(), (await minta('me', baru)).status, (await minta('me', ibu)).status], [['ayah', 'ibu'], 200, 401]);
  await db.setting.create({ data: { key: 'uji', value: 'bisa ditulis' } });
  assert.equal(new Database(join(folder, 'cashflow.db')).pragma('journal_mode', { simple: true }), 'wal');

  assert.ok(Date.parse((await (await minta('backup', baru)).json()).sebelumPulih) > Date.now() - 60_000);
  assert.equal((await minta('backup/pulihkan', baru, { dari: 'sebelum' })).status, 200);
  assert.deepEqual(await namaAkun(), ['ayah', 'ibu', 'kakak']);
});

test('pulihkan dari berkas unduhan mengembalikan foto yang hilang, tanpa sisa', async () => {
  rmSync(foto);
  const r = await unggah(berkas);
  assert.equal(r.status, 200);
  assert.equal((await r.json()).foto, 1);
  assert.deepEqual([await namaAkun(), readFileSync(foto, 'utf8')], [['ayah', 'ibu'], 'isi a']);
  const x = new Database(join(folder, 'cashflow.db'));
  assert.equal(x.prepare("SELECT count(*) FROM sqlite_master WHERE name = 'foto_backup'").pluck().get(), 0);
  x.close();
  assert.deepEqual(readdirSync(join(folder, 'backup/sementara')).filter((n) => /^(pulih|unggah)-/.test(n)), []);
});

test('berkas yang salah ditolak tanpa mengubah apa-apa', async () => {
  const sebelum = await namaAkun();
  const salah = {
    acak: Buffer.from('bukan database'.repeat(10_000)),
    terpotong: berkas.subarray(0, berkas.length / 2),
    'versi lebih baru': ubahan(berkas, "INSERT INTO _prisma_migrations (id, checksum, migration_name, finished_at) VALUES ('x', 'x', '29990101000000_nanti', 1)"),
    'tanpa admin': ubahan(berkas, "DELETE FROM devices; UPDATE users SET role = 'anggota'"),
    'database lain': ubahan(berkas, 'DROP TABLE receipt_items; DROP TABLE receipts; DROP TABLE transactions'),
  };
  for (const [nama, isi] of Object.entries(salah)) {
    const r = await unggah(isi);
    assert.equal(r.status, 400, nama);
    assert.match((await r.json()).pesan, /Tidak ada yang diubah/, nama);
    assert.deepEqual(await namaAkun(), sebelum, nama);
  }
  await minta('backup/unggah', admin, { mulai: 0, isi: 'YWJj' });
  assert.equal((await minta('backup/unggah', admin, { mulai: 99, isi: 'YWJj' })).status, 400, 'potongan yang meloncat');
});

test('nama foto dari luar tidak bisa menulis ke tempat lain', async () => {
  const r = await unggah(ubahan(berkas, "INSERT INTO foto_backup VALUES ('../lolos.jpg', x'00'), ('/tmp/lolos.jpg', x'00'), ('x.sh', x'00')"));
  assert.equal(r.status, 200);
  assert.deepEqual([existsSync(join(folder, 'lolos.jpg')), readdirSync(join(folder, 'nota'))], [false, ['a.jpg']]);
});

test('backup versi lama dinaikkan dulu', async () => {
  const r = await unggah(ubahan(berkas, "DROP TABLE recurring_skips; DELETE FROM _prisma_migrations WHERE migration_name LIKE '%berulang'; DROP INDEX transactions_jatuh_tempo_key; DROP TABLE recurring_rules; ALTER TABLE transactions DROP COLUMN recurring_id; ALTER TABLE transactions DROP COLUMN due_date"));
  assert.equal(r.status, 200, await r.clone().text());
  assert.equal(await db.recurringRule.count(), 0);
});

test('pindah server: ID server dan sesi HP keluarga ikut, yang memulihkan masuk lagi', async () => {
  const lama = await masuk('ibu');
  await minta('backup', admin, {});
  const dariLama = Buffer.from(await (await unduh()).arrayBuffer());
  const { serverId } = await (await minta('health')).json();
  // Seolah server baru: ID dan akunnya lain.
  await db.device.deleteMany(); await db.user.deleteMany(); await db.setting.update({ where: { key: 'server_id' }, data: { value: 'server-baru' } });
  const paman = await akun('paman', 'admin');
  assert.equal((await (await minta('health')).json()).serverId, 'server-baru');
  const hasil = await (await unggah(dariLama, paman)).json();
  assert.deepEqual([hasil.tetapMasuk, hasil.serverId, (await (await minta('health')).json()).serverId], [false, serverId, serverId]);
  assert.deepEqual([(await minta('me', lama)).status, (await minta('me', paman)).status, await namaAkun()], [200, 401, ['ayah', 'ibu']]);
});
