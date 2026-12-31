import { randomBytes } from 'node:crypto';
import { appendFileSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Express } from 'express';
import { IsianSalah } from './akun.ts';
import { FOLDER_DATA } from './berkas.ts';
import { buatBackup, daftarBackup, FOLDER_HARIAN, FOLDER_SEMENTARA, satuBerkas, sebelumPulih } from './cadangan.ts';
import { tanggalJakarta, type Bagi } from './catatan.ts';
import { pulihkan } from './pulih.ts';

const FOLDER = join(FOLDER_DATA, 'apk');
mkdirSync(FOLDER, { recursive: true });

/** APK terbaru yang ditaruh admin di server. Namanya memuat versi, dibuat oleh Gradle. */
export const apkTerbaru = () => readdirSync(FOLDER)
  .flatMap((nama) => { const versi = nama.match(/^cashflow-(\d+\.\d+\.\d+)-release\.apk$/)?.[1]; return versi ? [{ nama, versi }] : []; })
  .sort((a, b) => b.versi.localeCompare(a.versi, undefined, { numeric: true }))[0];

export function pasangRilis(app: Express, bagi: Bagi) {
  /** Tanpa login: isinya tidak rahasia, dan HP baru belum bisa masuk. */
  app.get('/api/apk', (_req, res) => {
    const apk = apkTerbaru();
    if (apk) res.download(join(FOLDER, apk.nama), `cashflow-${apk.versi}.apk`, { headers: { 'Content-Type': 'application/vnd.android.package-archive' } });
    else res.status(404).type('text').send('Aplikasi Android belum ditaruh di server ini.');
  });

  const isi = () => ({ hariIni: tanggalJakarta(), backup: daftarBackup(), sebelumPulih: sebelumPulih()?.waktu });
  app.get('/api/backup', bagi('admin', async () => isi()));
  app.post('/api/backup', bagi('admin', async () => {
    await buatBackup(tanggalJakarta()).catch((e) => {
      console.error('Backup gagal:', e);
      throw new IsianSalah('Backup gagal dibuat. Backup yang sudah ada tidak berubah. Cek sisa tempat di server.');
    });
    return isi();
  }));

  /** Alamat unduh sementara, karena unduhan browser tidak bisa membawa token masuk. */
  const unduhan = new Map<string, { berkas: string; nama: string }>();
  app.post('/api/backup/:id/unduh', bagi('admin', async (req) => {
    const berkas = satuBerkas(req.params.id);
    if (!berkas) throw new IsianSalah('Backup tanggal itu sudah tidak ada.');
    const tiket = randomBytes(32).toString('base64url');
    unduhan.set(tiket, { berkas, nama: `cash-mrk-${req.params.id}.db` });
    setTimeout(() => { unduhan.delete(tiket); rmSync(berkas, { force: true }); }, 10 * 60_000).unref();
    return { tiket };
  }));
  app.get('/api/backup/unduh/:tiket', (req, res) => {
    const x = unduhan.get(req.params.tiket);
    if (x) res.download(x.berkas, x.nama, { headers: { 'Content-Type': 'application/octet-stream', 'Cache-Control': 'no-store' } });
    else res.status(404).type('text').send('Alamat unduhan ini sudah tidak berlaku. Unduh lagi dari Akun > Backup.');
  });

  /** Berkas dikirim per potong, jadi tidak terhalang batas unggah proxy atau batas waktu. */
  const unggahan = (perangkatId: string) => join(FOLDER_SEMENTARA, `unggah-${perangkatId}.db`);
  app.post('/api/backup/unggah', bagi('admin', async (req, _res, d) => {
    const { mulai, isi: potong } = req.body ?? {};
    if (typeof potong !== 'string' || !potong) throw new IsianSalah('Berkasnya kosong.');
    const berkas = unggahan(d.id);
    mkdirSync(FOLDER_SEMENTARA, { recursive: true });
    if (mulai === 0) writeFileSync(berkas, '');
    if (!existsSync(berkas) || statSync(berkas).size !== mulai) throw new IsianSalah('Kiriman berkasnya terputus. Coba lagi dari awal.');
    appendFileSync(berkas, Buffer.from(potong, 'base64'));
  }));

  /** `dari`: tanggal backup harian, "sebelum" untuk membatalkan pemulihan terakhir, atau "unggahan". */
  app.post('/api/backup/pulihkan', bagi('admin', async (req, _res, d) => {
    const dari = req.body?.dari;
    const berkas = dari === 'unggahan' ? unggahan(d.id) : dari === 'sebelum' ? sebelumPulih()?.berkas
      : daftarBackup().some((b) => b.tanggal === dari) ? join(FOLDER_HARIAN, dari, 'cashflow.db') : undefined;
    if (!berkas || !existsSync(berkas)) throw new IsianSalah('Backup itu sudah tidak ada. Tidak ada yang diubah.');
    try {
      return await pulihkan(berkas, d.id);
    } finally {
      if (dari === 'unggahan') rmSync(berkas, { force: true });
    }
  }));
}
