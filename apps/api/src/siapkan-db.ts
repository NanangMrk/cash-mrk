import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import Database from 'better-sqlite3';
import { BERKAS_DB, FOLDER_DATA } from './berkas.ts';

const AKAR = join(import.meta.dirname, '..');

/** Backup lewat API backup SQLite, supaya isi berkas WAL ikut. */
export async function backup(nama: string) {
  const folder = join(FOLDER_DATA, 'backup');
  mkdirSync(folder, { recursive: true });
  const tujuan = join(folder, nama);
  const db = new Database(BERKAS_DB, { fileMustExist: true });
  try {
    await db.backup(tujuan);
  } finally {
    db.close();
  }
  return tujuan;
}

function adaMigrasiBaru() {
  const db = new Database(BERKAS_DB, { fileMustExist: true });
  try {
    const tabel = db.prepare("SELECT 1 FROM sqlite_master WHERE name = '_prisma_migrations'").get();
    const sudah = tabel
      ? db.prepare('SELECT migration_name FROM _prisma_migrations WHERE finished_at IS NOT NULL').pluck().all()
      : [];
    return readdirSync(join(AKAR, 'prisma/migrations'), { withFileTypes: true })
      .some((d) => d.isDirectory() && !sudah.includes(d.name));
  } finally {
    db.close();
  }
}

/** Backup dulu, lalu migrasi, lalu WAL. Gagal di salah satunya berarti server tidak menyala. */
export async function siapkanDb() {
  mkdirSync(FOLDER_DATA, { recursive: true });
  if (existsSync(BERKAS_DB)) {
    if (!adaMigrasiBaru()) return aktifkanWal();
    const waktu = new Date().toISOString().replace(/[:.]/g, '-');
    console.log('Backup sebelum migrasi:', await backup(`sebelum-migrasi-${waktu}.db`));
  }
  // DATA_DIR boleh relatif terhadap folder server dijalankan, sedangkan migrasi berjalan dari apps/api.
  execFileSync('npx', ['prisma', 'migrate', 'deploy'], { cwd: AKAR, stdio: 'inherit', env: { ...process.env, DATA_DIR: FOLDER_DATA } });
  aktifkanWal();
}

function aktifkanWal() {
  const db = new Database(BERKAS_DB);
  try {
    const mode = db.pragma('journal_mode = WAL', { simple: true });
    if (mode !== 'wal') throw new Error(`WAL gagal aktif, mode sekarang: ${mode}`);
  } finally {
    db.close();
  }
}
