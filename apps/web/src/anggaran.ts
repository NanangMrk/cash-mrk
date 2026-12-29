import { rupiah, type Data, type Kategori } from './catatan.ts';

export type BarisAnggaran = { kategori: Kategori; batas: number; terpakai: number; status: 'lewat' | 'hampir' | 'aman'; persen: number };
const URUTAN = { lewat: 0, hampir: 1, aman: 2 };

/** Pemakaian anggaran bulan berjalan, yang paling mendesak di atas (DESIGN 6.9). Ikut menghitung antrean. */
export function hitungAnggaran({ anggaran = [], kategori, transaksi, periode }: Data) {
  const baris = anggaran.flatMap(({ kategoriId, batas }): BarisAnggaran[] => {
    const k = kategori.find((x) => x.id === kategoriId);
    if (!k) return [];
    const terpakai = transaksi.reduce((n, t) => n + (t.jenis === 'keluar' && t.kategoriId === kategoriId && t.tanggal >= periode.mulai && t.tanggal <= periode.selesai ? t.nominal : 0), 0);
    return [{ kategori: k, batas, terpakai, status: terpakai > batas ? 'lewat' : terpakai * 100 >= batas * 80 ? 'hampir' : 'aman', persen: Math.min(100, Math.round((terpakai / batas) * 100)) }];
  }).sort((a, b) => URUTAN[a.status] - URUTAN[b.status] || (a.status === 'aman' ? b.terpakai - a.terpakai : b.terpakai / b.batas - a.terpakai / a.batas));
  const batas = baris.reduce((n, b) => n + b.batas, 0);
  return { baris, batas, sisa: batas - baris.reduce((n, b) => n + b.terpakai, 0) };
}

export const teksSisa = ({ batas, terpakai }: Pick<BarisAnggaran, 'batas' | 'terpakai'>) => `${terpakai > batas ? 'Lewat' : 'Sisa'} ${rupiah(Math.abs(batas - terpakai))}`;

/** Ambang yang sudah dicapai, misalnya "keluar-makan/80". Yang sudah 100% ikut menandai 80%, supaya tidak diperingatkan mundur. */
export const tandaAnggaran = (baris: BarisAnggaran[]) =>
  baris.flatMap((b) => [80, 100].filter((n) => b.terpakai * 100 >= b.batas * n).map((n) => `${b.kategori.id}/${n}`));

export type Peringatan = { baris: BarisAnggaran; judul: string; isi: string };

/** Satu peringatan per kategori dari ambang yang baru dicapai. */
export const peringatanBaru = (baris: BarisAnggaran[], tandaBaru: string[]): Peringatan[] =>
  baris.filter((b) => tandaBaru.some((t) => t.startsWith(`${b.kategori.id}/`))).map((b) => ({
    baris: b,
    judul: `Anggaran ${b.kategori.nama} ${b.status === 'lewat' ? 'sudah lewat' : b.terpakai === b.batas ? 'sudah habis' : 'hampir habis'}`,
    isi: `${teksSisa(b)} dari ${rupiah(b.batas)}.`,
  }));
