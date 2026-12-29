import type { NamaIkon } from './komponen/IkonKategori.tsx';
import { tanggalPendek, type Data, type Periode, type Transaksi } from './catatan.ts';

/** `lalu` kosong bila belum ada catatan sebelum periode ini. */
export type BahanLaporan = { periode: Periode; lalu?: Periode; transaksi: Transaksi[] };
/** Tanpa `bulan` berarti bulan berjalan. shortcut: anggota dibedakan dari namanya; pakai id bila ada dua nama yang sama. */
export type SaringLaporan = { bulan?: string; dompetId?: string; oleh?: string };

const geser = (tanggal: string, hari: number) => new Date(Date.parse(tanggal) + hari * 86400_000).toISOString().slice(0, 10);

/** Pengeluaran satu periode dibandingkan periode sebelumnya, sampai hari ke-sekian yang sama (PRD 5.8). */
export function hitungLaporan({ periode, lalu, transaksi }: BahanLaporan, saring: SaringLaporan, kini: string) {
  const berjalan = kini >= periode.mulai && kini <= periode.selesai;
  const hariKe = (Date.parse(kini) - Date.parse(periode.mulai)) / 86400_000;
  const sampai = lalu && (berjalan ? [geser(lalu.mulai, hariKe), lalu.selesai].sort()[0] : lalu.selesai);
  const keluar = transaksi.filter((t) => t.jenis === 'keluar' && (!saring.dompetId || t.dompetId === saring.dompetId) && (!saring.oleh || t.oleh === saring.oleh));
  const antara = (a: string, b: string) => keluar.filter((t) => t.tanggal >= a && t.tanggal <= b);
  const jumlah = (isi: Transaksi[]) => isi.reduce((n, t) => n + t.nominal, 0);

  const isi = antara(periode.mulai, periode.selesai);
  const total = jumlah(isi);
  const per = new Map<string, number>();
  for (const t of isi) per.set(t.kategoriId!, (per.get(t.kategoriId!) ?? 0) + t.nominal);
  const kategori = [...per].map(([id, n]) => ({ id, jumlah: n })).sort((a, b) => b.jumlah - a.jumlah);
  return {
    berjalan, isi, total, kategori,
    banding: lalu && sampai ? { mulai: lalu.mulai, selesai: sampai, selisih: total - jumlah(antara(lalu.mulai, sampai)) } : undefined,
  };
}

/** Bulan berjalan dihitung dari data di perangkat, jadi tetap jalan saat offline dan mengikutkan antrean. */
export const bahanBulanIni = (d: Data): BahanLaporan => ({
  periode: d.periode, transaksi: d.transaksi, lalu: d.bulanPertama && d.bulanPertama < d.periode.nama ? d.periodeLalu : undefined,
});

/** "1–29 Nov", atau "25 Okt–23 Nov" bila melewati bulan. */
export const rentang = (a: string, b: string) =>
  a === b ? tanggalPendek(a) : `${a.slice(0, 7) === b.slice(0, 7) ? Number(a.slice(8)) : tanggalPendek(a)}–${tanggalPendek(b)}`;

/** "Desember", atau "Desember 2025" bila bukan tahun `kini`. */
export const namaBulan = (bulan: string, kini: string) =>
  new Date(bulan).toLocaleDateString('id-ID', { month: 'long', timeZone: 'UTC', ...(bulan.slice(0, 4) !== kini.slice(0, 4) && { year: 'numeric' }) });

/** Dari bulan berjalan mundur sampai bulan pertama yang ada catatannya. */
export function daftarBulan({ periode, bulanPertama = periode.nama }: Pick<Data, 'periode' | 'bulanPertama'>) {
  const isi = [periode.nama];
  while (isi.at(-1)! > bulanPertama) isi.push(geser(`${isi.at(-1)}-01`, -1).slice(0, 7));
  return isi;
}

/** Warna batang mengikuti warna utama ikonnya. */
export const WARNA: Record<NamaIkon, 'coral' | 'marigold' | 'blue' | 'green' | 'pink'> = {
  makan: 'marigold', 'belanja-dapur': 'coral', 'belanja-campur': 'blue', transport: 'green', 'listrik-air': 'blue', 'internet-pulsa': 'blue', rumah: 'coral',
  kesehatan: 'pink', pendidikan: 'green', hiburan: 'coral', sosial: 'pink', 'lain-lain': 'pink', gaji: 'marigold',
};
