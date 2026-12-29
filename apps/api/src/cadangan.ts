import { existsSync, linkSync, mkdirSync, readdirSync, renameSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';
import Database from 'better-sqlite3';
import { FOLDER_DATA } from './berkas.ts';
import { backup } from './siapkan-db.ts';

export const FOLDER_HARIAN = join(FOLDER_DATA, 'backup', 'harian');
const FOTO = join(FOLDER_DATA, 'nota');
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
