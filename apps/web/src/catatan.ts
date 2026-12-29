import type { Hewan } from './komponen/Celengan.tsx';
import type { NamaIkon } from './komponen/IkonKategori.tsx';
import type { Jadwal } from './berulang.ts';
import type { User } from './simpanan.ts';

export type Arah = 'masuk' | 'keluar';
export type Dompet = { id: string; nama: string; hewan: Hewan; saldoAwal: number; saldo: number; arsip: boolean };
export type Kategori = { id: string; nama: string; ikon: NamaIkon; jenis: Arah; arsip: boolean };
export type Transaksi = {
  id: string; jenis: Arah | 'pindah' | 'sesuaikan'; nominal: number; dompetId: string; dompetTujuanId: string | null;
  kategoriId: string | null; tanggal: string; catatan: string; oleh: string; milikku: boolean; dibuat: string;
  /** Masih di antrean perangkat ini. `ditolak`: alasan server menolaknya. */
  belumTerkirim?: boolean; ditolak?: string;
  /** Foto notanya, kalau dicatat dari nota. */
  notaId?: string | null;
  /** Hasil konfirmasi transaksi berulang: jadwalnya dan jatuh tempo mana yang dicatat. */
  berulangId?: string | null; jatuhTempo?: string | null;
};
/** `nama` "YYYY-MM": bulan tempat periode itu berakhir. */
export type Periode = { nama: string; mulai: string; selesai: string };
export type Data = {
  /** Dua ini belum ada di data yang disimpan perangkat sebelum tahap 5. `bulanPertama`: nama periode paling awal yang ada catatannya. */
  periodeLalu?: Periode; bulanPertama?: string;
  user: User; periode: Periode; awalBulan: { sekarang: number; berikutnya: number }; dompet: Dompet[]; kategori: Kategori[]; transaksi: Transaksi[];
  /** Batas per kategori bulan berjalan; berlanjut sendiri ke bulan berikutnya. */
  anggaran?: { kategoriId: string; batas: number }[];
  /** Jadwal transaksi berulang. Yang menunggu konfirmasi dihitung dari sini, juga saat offline. */
  berulang?: Jadwal[];
  /** Versi APK yang bisa diunduh dari server. */
  apk?: string | null;
  /** Ada mesin baca yang aktif di server. */
  bacaNota?: boolean;
};

export const NOMINAL_DIGIT = 11;

export const ribuan = (n: number | string) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
export const rupiah = (n: number) => `${n < 0 ? '−' : ''}Rp${ribuan(Math.abs(n))}`;
export const bertanda = (n: number) => (n > 0 ? '+' : '') + rupiah(n);

/** Digit dari nominal yang diketik atau ditempel. Sen di belakang koma dibuang: "Rp50.000,00" menjadi "50000". */
export const bacaKetikan = (x: string) => x.replace(/,\d{0,2}$/, '').replace(/\D/g, '').replace(/^0+(?=\d)/, '');
/** Letak kursor paling kiri yang masih punya `kanan` digit di sebelah kanannya, tidak pernah di dalam "Rp". */
export function posisiKursor(teks: string, kanan: number) {
  let i = teks.length;
  for (let sisa = kanan; sisa > 0 && i > 0; i--) if (/\d/.test(teks[i - 1])) sisa--;
  return Math.max(teks[i - 1] === '.' ? i - 1 : i, Math.min(2, teks.length));
}

/** Tanggal di Indonesia barat, sama dengan yang dipakai server. */
export const hariIni = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Jakarta' });

const HARI = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

export const tanggalPendek = (t: string) => `${Number(t.slice(8))} ${BULAN[Number(t.slice(5, 7)) - 1]}`;
function dekat(t: string, kini: string) {
  const selisih = (Date.parse(kini) - Date.parse(t)) / 86400_000;
  return selisih === 0 ? 'Hari ini' : selisih === 1 ? 'Kemarin' : undefined;
}
/** "Hari ini", "Kemarin", atau "Min, 27 Des". */
export const namaTanggal = (t: string, kini: string) => dekat(t, kini) ?? `${HARI[new Date(t).getUTCDay()]}, ${tanggalPendek(t)}`;
/** Seperti di atas, tetapi tanggalnya selalu disebut: "Hari ini, 29 Des". */
export const tanggalLengkap = (t: string, kini: string) => {
  const d = dekat(t, kini);
  return d ? `${d}, ${tanggalPendek(t)}` : namaTanggal(t, kini);
};

/** "14.20" untuk hari ini, selain itu "28 Des 14.20". */
export function jamSinkron(waktu: string, kini = hariIni()) {
  const [t, jam] = new Date(waktu).toLocaleString('sv-SE', { timeZone: 'Asia/Jakarta' }).split(' ');
  return `${t === kini ? '' : `${tanggalPendek(t)} `}${jam.slice(0, 5).replace(':', '.')}`;
}

/** Periode sesudah `p` bila bulan mulai tanggal `mulai`. Aturannya sama dengan `periodeSaat` di server. */
export function periodeLanjut(p: Periode, mulai: number): Periode {
  const [th, bl] = p.nama.split('-').map(Number);
  const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);
  return {
    nama: iso(Date.UTC(th, bl, 1)).slice(0, 7),
    mulai: iso(Date.parse(p.selesai) + 86400_000),
    selesai: iso(mulai === 1 ? Date.UTC(th, bl + 1, 0) : Date.UTC(th, bl, mulai - 1)),
  };
}

/** Perubahan uang keluarga. Pindah dompet dan penyesuaian saldo bukan pemasukan atau pengeluaran. */
export const arus = (t: Transaksi) => (t.jenis === 'masuk' ? t.nominal : t.jenis === 'keluar' ? -t.nominal : 0);

export function totalPeriode({ transaksi, periode }: Data) {
  const total = { masuk: 0, keluar: 0 };
  for (const t of transaksi)
    if ((t.jenis === 'masuk' || t.jenis === 'keluar') && t.tanggal >= periode.mulai && t.tanggal <= periode.selesai) total[t.jenis] += t.nominal;
  return total;
}

/** Teks satu catatan untuk daftar dan rincian. */
export function uraikan(t: Transaksi, data: Data) {
  const dompet = data.dompet.find((d) => d.id === t.dompetId);
  const tujuan = data.dompet.find((d) => d.id === t.dompetTujuanId);
  const kategori = data.kategori.find((k) => k.id === t.kategoriId);
  const jenis = t.jenis === 'pindah' ? 'Pindah dompet' : t.jenis === 'sesuaikan' ? 'Sesuaikan saldo' : kategori?.nama ?? '';
  return {
    kategori, hewan: dompet?.hewan, jenis,
    judul: t.catatan || jenis,
    dompet: tujuan ? `${dompet?.nama} ke ${tujuan.nama}` : dompet?.nama ?? '',
    nominal: t.jenis === 'pindah' ? rupiah(t.nominal) : bertanda(t.jenis === 'keluar' ? -t.nominal : t.nominal),
  };
}

export type Saring = 'semua' | Arah;

/** Daftar per hari, terbaru di atas, sesuai saringan dan kata pencarian. */
export function perHari(data: Data, saring: Saring, cari: string) {
  const kata = cari.trim().toLowerCase();
  const angka = kata.replace(/[.\s]|rp/g, '');
  const hari = new Map<string, Transaksi[]>();
  for (const t of data.transaksi) {
    if (saring !== 'semua' && t.jenis !== saring) continue;
    if (kata) {
      const u = uraikan(t, data);
      const cocok = [u.judul, u.jenis, u.dompet, t.oleh].some((x) => x.toLowerCase().includes(kata))
        || (/^\d+$/.test(angka) && String(Math.abs(t.nominal)).includes(angka));
      if (!cocok) continue;
    }
    hari.set(t.tanggal, [...(hari.get(t.tanggal) ?? []), t]);
  }
  return [...hari].map(([tanggal, isi]) => ({ tanggal, isi, jumlah: isi.reduce((n, t) => n + arus(t), 0) }));
}

/** Catatan terakhir yang kubuat untuk jenis itu; dompet dan kategorinya menjadi pilihan awal. */
export const terakhirku = (data: Data, jenis: Transaksi['jenis']) =>
  data.transaksi.filter((t) => t.milikku && t.jenis === jenis).sort((a, b) => b.dibuat.localeCompare(a.dibuat))[0];

export const salam = (jam = new Date().getHours()) => (jam < 4 ? 'Malam' : jam < 11 ? 'Pagi' : jam < 15 ? 'Siang' : jam < 18 ? 'Sore' : 'Malam');
