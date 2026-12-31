import { copyFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import Database from 'better-sqlite3';
import { IsianSalah } from './akun.ts';
import { BERKAS_DB } from './berkas.ts';
import { FOLDER_SEMENTARA, keluarkanFoto, kembalikanFoto, periksaDb, simpanSebelumPulih } from './cadangan.ts';
import { cekMigrasi, migrasi } from './siapkan-db.ts';

let memulihkan = false;
/** Selama memulihkan, permintaan lain ditahan supaya tidak ada catatan yang masuk ke isi lama lalu hilang. HP mengirimnya lagi nanti. */
export const sedangMemulihkan = () => memulihkan;

/** Menyiapkan salinan backup sampai siap dipakai versi ini. Database yang sedang dipakai belum disentuh. */
function siapkan(sumber: string, folder: string) {
  const baru = join(folder, 'cashflow.db');
  copyFileSync(sumber, baru);
  try {
    periksaDb(baru);
  } catch {
    throw new IsianSalah('Berkas ini bukan backup cash-mrk, atau isinya rusak. Tidak ada yang diubah.');
  }
  const { belum, asing } = cekMigrasi(baru);
  if (asing) throw new IsianSalah('Backup ini dari versi yang lebih baru. Perbarui dulu server ini. Tidak ada yang diubah.');
  if (belum) migrasi(folder);
  const db = new Database(baru);
  try {
    if (!db.prepare("SELECT 1 FROM settings WHERE key = 'server_id'").get() || !db.prepare("SELECT 1 FROM users WHERE role = 'admin' AND active").get())
      throw new IsianSalah('Backup ini tidak punya akun admin yang aktif. Tidak ada yang diubah.');
  } finally {
    db.close();
  }
  return baru;
}

/** Mengganti isi database selagi server menyala, dalam satu transaksi SQLite: gagal di tengah berarti isi lama tetap utuh. */
export async function pulihkan(sumber: string, perangkatId: string) {
  if (memulihkan) throw new IsianSalah('Pemulihan lain sedang berjalan. Tunggu sebentar, ya.');
  memulihkan = true;
  mkdirSync(FOLDER_SEMENTARA, { recursive: true });
  const folder = mkdtempSync(join(FOLDER_SEMENTARA, 'pulih-'));
  try {
    const baru = siapkan(sumber, folder);
    const foto = keluarkanFoto(baru) + kembalikanFoto(join(dirname(sumber), 'nota'));
    periksaDb(await simpanSebelumPulih());

    const db = new Database(baru);
    try {
      db.prepare('ATTACH ? AS kini').run(BERKAS_DB);
      const id = (skema: string) => db.prepare(`SELECT value FROM ${skema}.settings WHERE key = 'server_id'`).pluck().get();
      // Server yang sama: yang sedang masuk tetap masuk, dan perangkat yang sudah dikeluarkan tidak hidup lagi.
      if (id('main') === id('kini')) db.exec('DELETE FROM main.devices; INSERT INTO main.devices SELECT * FROM kini.devices WHERE user_id IN (SELECT id FROM main.users)');
      db.exec('DETACH kini');
      const hasil = {
        serverId: id('main') as string,
        catatan: db.prepare('SELECT count(*) FROM transactions WHERE deleted_at IS NULL').pluck().get() as number,
        foto,
        tetapMasuk: !!db.prepare('SELECT 1 FROM devices d JOIN users u ON u.id = d.user_id WHERE d.id = ? AND d.revoked_at IS NULL AND u.active').get(perangkatId),
      };
      await db.backup(BERKAS_DB, { progress: () => 0x7fffffff }); // sekali jalan, supaya databasenya tidak lama terkunci
      return hasil;
    } finally {
      db.close();
    }
  } catch (e) {
    if (e instanceof IsianSalah) throw e;
    console.error('Pemulihan gagal:', e);
    throw new IsianSalah('Pemulihan gagal. Catatan yang sekarang tidak berubah. Cek sisa tempat di server.');
  } finally {
    memulihkan = false;
    rmSync(folder, { recursive: true, force: true });
  }
}
