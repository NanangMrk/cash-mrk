/** Mengembalikan database dan foto nota dari backup. Dijalankan saat `api` berhenti; langkahnya di README. */
import { copyFileSync, existsSync, mkdirSync, readdirSync, renameSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { BERKAS_DB, FOLDER_DATA } from './berkas.ts';
import { adalahFoto, daftarBackup, FOLDER_HARIAN, periksaDb } from './cadangan.ts';
import { backup } from './siapkan-db.ts';

function berhenti(pesan: string): never {
  console.error(pesan);
  process.exit(1);
}

const nama = process.argv[2];
if (!nama) berhenti(`Sebutkan tanggal backup-nya. Yang ada: ${daftarBackup().map((b) => b.tanggal).join(', ') || 'belum ada'}`);
// Tanggal, atau berkas .db seperti sebelum-migrasi-….db (tanpa foto).
const sumber = nama.endsWith('.db') ? resolve(FOLDER_DATA, 'backup', nama) : join(FOLDER_HARIAN, nama, 'cashflow.db');
if (!existsSync(sumber)) berhenti(`Backup "${nama}" tidak ada. Tidak ada yang diubah.`);

// Mengganti database yang sedang dibuka merusak isinya.
for (const alamat of ['http://api:3000', `http://localhost:${process.env.PORT ?? 3000}`])
  if (await fetch(`${alamat}/api/health`, { signal: AbortSignal.timeout(3000) }).then(() => true, () => false))
    berhenti('Server masih menyala. Hentikan dulu dengan: docker-compose stop api. Tidak ada yang diubah.');

const baru = `${BERKAS_DB}.pulih`;
rmSync(baru, { force: true });
copyFileSync(sumber, baru);
const isi = periksaDb(baru);

if (existsSync(BERKAS_DB)) {
  const lama = await backup(`sebelum-pulih-${new Date().toISOString().replace(/[:.]/g, '-')}.db`);
  periksaDb(lama);
  console.log('Isi yang sekarang disimpan dulu di', lama);
}
// Berkas WAL milik database lama. Kalau tertinggal, isinya bisa tercampur ke yang baru.
for (const x of ['-wal', '-shm']) rmSync(BERKAS_DB + x, { force: true });
renameSync(baru, BERKAS_DB);

const foto = nama.endsWith('.db') ? undefined : join(FOLDER_HARIAN, nama, 'nota');
let kembali = 0;
if (foto && existsSync(foto)) {
  const tujuan = join(FOLDER_DATA, 'nota');
  mkdirSync(tujuan, { recursive: true });
  // Foto yang lebih baru dibiarkan: belum tentu ada di tempat lain.
  for (const n of readdirSync(foto).filter(adalahFoto)) if (!existsSync(join(tujuan, n))) { copyFileSync(join(foto, n), join(tujuan, n)); kembali++; }
}
console.log(`Selesai: ${isi.akun} akun, ${isi.catatan} catatan, ${kembali} foto dikembalikan. Nyalakan lagi dengan: docker-compose start api`);
