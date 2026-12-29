/** Periode "YYYY-MM" dinamai menurut bulan tempat ia berakhir (PRD 5.10). */
export type Aturan = { fromPeriod: string; startDay: number };

export function geserBulan(bulan: string, n: number) {
  const [th, bl] = bulan.split('-').map(Number);
  return new Date(Date.UTC(th, bl - 1 + n, 1)).toISOString().slice(0, 7);
}
const besok = (t: string) => new Date(Date.parse(t) + 86400_000).toISOString().slice(0, 10);

export const tanggalMulai = (aturan: Aturan[], bulan: string) =>
  aturan.filter((a) => a.fromPeriod <= bulan).sort((a, b) => b.fromPeriod.localeCompare(a.fromPeriod))[0]?.startDay ?? 1;

function akhir(aturan: Aturan[], bulan: string) {
  const [th, bl] = bulan.split('-').map(Number);
  // Tanggal 0 bulan berikutnya adalah hari terakhir bulan ini.
  const mulai = tanggalMulai(aturan, bulan);
  return new Date(mulai === 1 ? Date.UTC(th, bl, 0) : Date.UTC(th, bl - 1, mulai - 1)).toISOString().slice(0, 10);
}

/** Periode bernama `nama`, "YYYY-MM". */
export const periodeNama = (aturan: Aturan[], nama: string) =>
  ({ nama, mulai: besok(akhir(aturan, geserBulan(nama, -1))), selesai: akhir(aturan, nama) });

/**
 * Periode yang memuat `hari`. Setiap periode mulai sehari setelah periode sebelumnya berakhir,
 * jadi saat aturan berganti tidak ada hari yang terlewat, terhitung dua kali, atau nama bulan yang berulang.
 */
export function periodeSaat(aturan: Aturan[], hari: string) {
  let nama = hari.slice(0, 7);
  if (hari > akhir(aturan, nama)) nama = geserBulan(nama, 1);
  return periodeNama(aturan, nama);
}
