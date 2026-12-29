import { siapkanDb } from './siapkan-db.ts';

await siapkanDb();
const { buatApp } = await import('./app.ts');
const { db } = await import('./db.ts');
const { buatAdminPertama } = await import('./akun.ts');
const { ADMIN_USERNAME = 'admin', ADMIN_PASSWORD } = process.env;
if (ADMIN_PASSWORD && await buatAdminPertama({ name: 'Admin', username: ADMIN_USERNAME, password: ADMIN_PASSWORD }))
  console.log(`Akun awal "${ADMIN_USERNAME}" dibuat.`);

const { buangNotaLama } = await import('./nota.ts');
const bersihkan = () => buangNotaLama().catch((e) => console.error('Gagal membuang nota lama:', e));
void bersihkan();
setInterval(bersihkan, 86400_000).unref();

const { backupHarian } = await import('./cadangan.ts');
const { tanggalJakarta } = await import('./catatan.ts');
const cadangkan = () => backupHarian(tanggalJakarta()).catch((e) => console.error('Backup harian gagal, dicoba lagi sejam lagi:', e));
void cadangkan();
setInterval(cadangkan, 3600_000).unref();

const { PORT, HOST } = await import('./berkas.ts');
const server = (await buatApp()).listen(Number(PORT), HOST as string, (e) => {
  if (e) throw e;
  console.log(`API menyala di port ${PORT}`);
});

process.on('SIGTERM', () => server.close(async () => {
  await db.$disconnect();
  process.exit(0);
}));
