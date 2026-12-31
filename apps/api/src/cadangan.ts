import { randomUUID } from 'node:crypto';
import { copyFileSync, existsSync, linkSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import Database from 'better-sqlite3';
import { FOLDER_DATA } from './berkas.ts';
import { backup } from './siapkan-db.ts';

export const FOLDER_HARIAN = join(FOLDER_DATA, 'backup', 'harian');
const FOTO = join(FOLDER_DATA, 'nota');
/** Berkas unduhan, unggahan, dan pemulihan yang sedang dikerjakan. Sisanya dibuang setiap backup dibuat. */
export const FOLDER_SEMENTARA = join(FOLDER_DATA, 'backup', 'sementara');
const DISIMPAN = 14;
const POLA = /^\d{4}-\d\d-\d\d$/;

export const adalahFoto = (n: string) => n.endsWith('.jpg');
const daftarNama = () => (existsSync(FOLDER_HARIAN) ? readdirSync(FOLDER_HARIAN).filter((n) => POLA.test(n)).sort().reverse() : []);

/** Menolak berkas yang bukan database Cashflow atau rusak. Mode WAL-nya dimatikan supaya backup utuh dalam satu berkas; server menyalakannya lagi. */
export function periksaDb(berkas: string) {
  const db = new Database(berkas, { fileMustExist: true });
  try {
    db.pragma('journal_mode = DELETE');
    if (db.pragma('integrity_check', { simple: true }) !== 'ok') throw new Error(`${berkas} rusak.`);
    return db.prepare('SELECT (SELECT count(*) FROM users) AS akun, (SELECT count(*) FROM transactions) AS catatan').get() as { akun: number; catatan: number };
  } finally {
    db.close();
  }
}

/** Database dan foto nota ke satu folder per hari. Baru dianggap jadi setelah isinya diperiksa; yang lama tidak disentuh sebelum itu. */
async function buat(hari: string) {
  mkdirSync(FOLDER_HARIAN, { recursive: true });
  const sementara = join(FOLDER_HARIAN, '.sementara');
  rmSync(sementara, { recursive: true, force: true });
  mkdirSync(join(sementara, 'nota'), { recursive: true });
  const berkas = await backup('harian/.sementara/cashflow.db');
  periksaDb(berkas);
  // Setelah database, supaya setiap nota di dalamnya pasti ada fotonya. Tautan, bukan salinan: foto tidak pernah diubah, jadi 14 hari tidak memakan 14 kali tempat.
  for (const n of existsSync(FOTO) ? readdirSync(FOTO).filter(adalahFoto) : []) linkSync(join(FOTO, n), join(sementara, 'nota', n));
  const tujuan = join(FOLDER_HARIAN, hari);
  rmSync(tujuan, { recursive: true, force: true });
  renameSync(sementara, tujuan);
  for (const n of daftarNama().slice(DISIMPAN)) rmSync(join(FOLDER_HARIAN, n), { recursive: true, force: true });
  for (const n of existsSync(FOLDER_SEMENTARA) ? readdirSync(FOLDER_SEMENTARA) : []) {
    const sisa = join(FOLDER_SEMENTARA, n);
    if (statSync(sisa).mtimeMs < Date.now() - 86400_000) rmSync(sisa, { recursive: true, force: true });
  }
}

let berjalan: Promise<void> | undefined;
/** Satu per satu: yang meminta di tengah jalan ikut menunggu yang sedang dibuat. */
export const buatBackup = (hari: string) => (berjalan ??= buat(hari).finally(() => { berjalan = undefined; }));

/** Dipanggil tiap jam, jadi server yang mati tengah malam tetap membuat backup hari itu saat menyala. */
export async function backupHarian(hari: string) {
  if (!daftarNama().includes(hari)) await buatBackup(hari);
}

export const daftarBackup = () => daftarNama().map((tanggal) => ({
  tanggal, ukuran: statSync(join(FOLDER_HARIAN, tanggal, 'cashflow.db')).size, foto: readdirSync(join(FOLDER_HARIAN, tanggal, 'nota')).length,
}));

/** Isi sebelum pemulihan terakhir, supaya pemulihan yang keliru bisa dibatalkan. */
export function sebelumPulih() {
  const folder = join(FOLDER_DATA, 'backup');
  const nama = existsSync(folder) ? readdirSync(folder).filter((n) => /^sebelum-pulih-[\dTZ-]+\.db$/.test(n)).sort().at(-1) : undefined;
  return nama ? { berkas: join(folder, nama), waktu: nama.slice(14, -3).replace(/T(\d\d)-(\d\d)-(\d\d)-(\d+)Z$/, 'T$1:$2:$3.$4Z') } : undefined;
}
export const simpanSebelumPulih = () => backup(`sebelum-pulih-${new Date().toISOString().replace(/[:.]/g, '-')}.db`);

/** Backup satu hari dalam satu berkas: database-nya, dengan foto nota di tabel tambahan. */
export function satuBerkas(tanggal: string) {
  if (!daftarNama().includes(tanggal)) return undefined;
  mkdirSync(FOLDER_SEMENTARA, { recursive: true });
  const tujuan = join(FOLDER_SEMENTARA, `${randomUUID()}.db`);
  copyFileSync(join(FOLDER_HARIAN, tanggal, 'cashflow.db'), tujuan);
  const db = new Database(tujuan);
  try {
    db.exec('CREATE TABLE foto_backup (nama TEXT PRIMARY KEY, isi BLOB NOT NULL)');
    const tambah = db.prepare('INSERT INTO foto_backup VALUES (?, ?)');
    const folder = join(FOLDER_HARIAN, tanggal, 'nota');
    db.transaction(() => { for (const n of readdirSync(folder).filter(adalahFoto)) tambah.run(n, readFileSync(join(folder, n))); })();
  } catch (e) {
    db.close();
    rmSync(tujuan, { force: true });
    throw e;
  }
  db.close();
  return tujuan;
}

/** Foto yang sudah ada dibiarkan: isinya tidak pernah diubah, dan yang lebih baru belum tentu ada di tempat lain. */
function taruhFoto(nama: string, isi: () => Buffer) {
  const tujuan = join(FOTO, nama);
  if (existsSync(tujuan)) return 0;
  mkdirSync(FOTO, { recursive: true });
  writeFileSync(`${tujuan}.pulih`, isi(), { flush: true });
  renameSync(`${tujuan}.pulih`, tujuan);
  return 1;
}
export const kembalikanFoto = (folder: string) =>
  (existsSync(folder) ? readdirSync(folder).filter(adalahFoto) : []).reduce((n, x) => n + taruhFoto(x, () => readFileSync(join(folder, x))), 0);

/** Memindahkan foto dari berkas unduhan ke folder nota, sehingga yang tersisa database biasa. Namanya dari luar, jadi diperiksa. */
export function keluarkanFoto(berkas: string) {
  const db = new Database(berkas, { fileMustExist: true });
  try {
    if (!db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'foto_backup'").get()) return 0;
    let n = 0;
    for (const f of db.prepare('SELECT nama, isi FROM foto_backup').iterate() as Iterable<{ nama: unknown; isi: unknown }>)
      if (typeof f.nama === 'string' && /^[\w-]+\.jpg$/.test(f.nama) && Buffer.isBuffer(f.isi)) { const isi = f.isi; n += taruhFoto(f.nama, () => isi); }
    db.exec('DROP TABLE foto_backup');
    db.exec('VACUUM');
    return n;
  } finally {
    db.close();
  }
}
