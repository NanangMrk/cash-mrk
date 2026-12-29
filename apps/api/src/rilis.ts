import { mkdirSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import type { Express } from 'express';
import { IsianSalah } from './akun.ts';
import { FOLDER_DATA } from './berkas.ts';
import { buatBackup, daftarBackup } from './cadangan.ts';
import { tanggalJakarta, type Bagi } from './catatan.ts';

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

  const isi = () => ({ hariIni: tanggalJakarta(), backup: daftarBackup() });
  app.get('/api/backup', bagi('admin', async () => isi()));
  app.post('/api/backup', bagi('admin', async () => {
    await buatBackup(tanggalJakarta()).catch((e) => {
      console.error('Backup gagal:', e);
      throw new IsianSalah('Backup gagal dibuat. Backup yang sudah ada tidak berubah. Cek sisa tempat di server.');
    });
    return isi();
  }));
}
