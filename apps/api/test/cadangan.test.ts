import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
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
const { backupHarian, buatBackup, daftarBackup, satuBerkas } = await import('../src/cadangan.ts');
const server = (await (await import('../src/app.ts')).buatApp()).listen(0);
after(async () => { server.close(); await db.$disconnect(); rmSync(folder, { recursive: true }); });

const port = () => (server.address() as AddressInfo).port;
const minta = async (jalur: string, token?: string, body?: object) => fetch(`http://127.0.0.1:${port()}/api/${jalur}`, {
  method: body ? 'POST' : 'GET', headers: { 'content-type': 'application/json', ...(token && { authorization: `Bearer ${token}` }) }, body: body && JSON.stringify(body),
});
const akun = async (username: string, role: string) => {
  await buatAkun({ name: username, username, role, password: 'sandi-uji-1' });
  return (await (await minta('login', undefined, { username, password: 'sandi-uji-1' })).json()).token as string;
};
const [admin, ibu] = [await akun('ayah', 'admin'), await akun('ibu', 'anggota')];
const harian = join(folder, 'backup/harian');
const foto = (n: string) => join(folder, 'nota', `${n}.jpg`);
mkdirSync(join(folder, 'nota'));

const jalankan = (nama: string[], port: number) => new Promise<{ kode: number; teks: string }>((ok) => {
  execFile(process.execPath, [join(import.meta.dirname, '../src/pulihkan.ts'), ...nama], { env: { ...process.env, DATA_DIR: folder, PORT: String(port) } },
    (e, out, err) => ok({ kode: e ? Number(e.code) : 0, teks: out + err }));
});
const namaAkun = () => { const x = new Database(join(folder, 'cashflow.db')); try { return x.prepare('SELECT username FROM users ORDER BY username').pluck().all(); } finally { x.close(); } };

test('backup harian: database dan foto, sekali sehari, 14 terakhir', async () => {
  writeFileSync(foto('a'), 'isi a');
  for (let i = 1; i <= 16; i++) await backupHarian(`2026-01-${String(i).padStart(2, '0')}`);
  assert.deepEqual([daftarBackup().length, daftarBackup()[0].tanggal, daftarBackup().at(-1)!.tanggal], [14, '2026-01-16', '2026-01-03']);
  writeFileSync(foto('b'), 'isi b');
  await backupHarian('2026-01-16');
  assert.equal(daftarBackup()[0].foto, 1, 'hari yang sama tidak dibuat ulang');
  await Promise.all([buatBackup('2026-01-16'), buatBackup('2026-01-16')]);
  assert.equal(daftarBackup()[0].foto, 2);
  rmSync(foto('a'));
  assert.equal(readFileSync(join(harian, '2026-01-16/nota/a.jpg'), 'utf8'), 'isi a', 'foto yang dihapus tetap ada di backup');
  assert.deepEqual(readdirSync(harian).filter((n) => n.startsWith('.')), []);
});

test('halaman backup hanya untuk admin', async () => {
  assert.deepEqual([(await minta('backup')).status, (await minta('backup', ibu)).status, (await minta('backup', ibu, {})).status], [401, 403, 403]);
  const { hariIni, backup } = await (await minta('backup', admin, {})).json();
  assert.equal(backup[0].tanggal, hariIni);
  assert.equal(backup.length, 14);
});

test('APK: versi terbaru, nama lain diabaikan', async () => {
  const versi = async () => (await (await minta('data', ibu)).json()).apk;
  assert.deepEqual([await versi(), (await minta('apk')).status], [null, 404]);
  for (const n of ['cashflow-1.9.0-release.apk', 'cashflow-1.10.0-release.apk', 'cashflow-2.0.0-debug.apk', 'cashflow-9.0.0-release-unsigned.apk', 'x.apk']) writeFileSync(join(folder, 'apk', n), n);
  const r = await minta('apk');
  assert.deepEqual([await versi(), r.headers.get('content-type'), await r.text()], ['1.10.0', 'application/vnd.android.package-archive', 'cashflow-1.10.0-release.apk']);
  assert.match(r.headers.get('content-disposition')!, /cashflow-1\.10\.0\.apk/);
});

test('pulihkan: menolak saat server menyala, menyimpan isi sekarang, lalu mengembalikan database dan foto', async () => {
  await buatBackup('2026-12-01'); // paling baru, berisi ayah dan ibu
  const tanggal = '2026-12-01';
  await akun('kakak', 'anggota');
  rmSync(foto('b')); writeFileSync(foto('c'), 'lebih baru');

  const nyala = await jalankan([tanggal], port());
  assert.deepEqual([nyala.kode, /masih menyala/.test(nyala.teks), namaAkun()], [1, true, ['ayah', 'ibu', 'kakak']]);
  await db.$disconnect();
  assert.match((await jalankan([], 1)).teks, /Yang ada: .*2026-12-01/);
  assert.equal((await jalankan(['2020-01-01'], 1)).kode, 1);
  mkdirSync(join(harian, '2025-01-01')); writeFileSync(join(harian, '2025-01-01/cashflow.db'), 'bukan database'.repeat(500));
  assert.equal((await jalankan(['2025-01-01'], 1)).kode, 1);
  assert.deepEqual(namaAkun(), ['ayah', 'ibu', 'kakak'], 'backup rusak tidak mengubah apa-apa');

  const r = await jalankan([tanggal], 1);
  assert.equal(r.kode, 0, r.teks);
  assert.deepEqual([namaAkun(), readFileSync(foto('b'), 'utf8'), existsSync(foto('c'))], [['ayah', 'ibu'], 'isi b', true]);
  const simpanan = readdirSync(join(folder, 'backup')).find((n) => n.startsWith('sebelum-pulih'))!;
  assert.equal((await jalankan([simpanan], 1)).kode, 0);
  assert.deepEqual(namaAkun(), ['ayah', 'ibu', 'kakak'], 'pemulihan yang keliru bisa dibatalkan');
  rmSync(foto('b'));
  const unduhan = satuBerkas(tanggal)!;
  assert.equal((await jalankan([unduhan], 1)).kode, 0);
  assert.deepEqual([namaAkun(), readFileSync(foto('b'), 'utf8')], [['ayah', 'ibu'], 'isi b'], 'berkas hasil Unduh juga bisa dipulihkan lewat terminal');
  assert.deepEqual([readdirSync(folder).filter((n) => /pulih|-wal|-shm/.test(n)), readdirSync(join(harian, tanggal))], [[], ['cashflow.db', 'nota']], 'tidak ada berkas sisa');
});
