import { rupiah, tanggalPendek, type Arah, type Data } from './catatan.ts';

export type Setiap = 'minggu' | 'bulan' | 'tahun';
/** `mulai`: jatuh tempo pertama. `selesai`: jatuh tempo yang sudah dicatat atau dilewati menurut server. */
export type Jadwal = {
  id: string; jenis: Arah; nominal: number; dompetId: string; kategoriId: string; catatan: string; setiap: Setiap; mulai: string; selesai: string[];
};
export type JatuhTempo = { jadwal: Jadwal; tanggal: string };

const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);
export const geserHari = (t: string, n: number) => iso(Date.parse(t) + n * 86400_000);

/** Jatuh tempo ke-n. Selalu dihitung dari yang pertama, supaya tanggal 31 kembali ke 31 setelah melewati bulan pendek (PRD 5.7). */
function keN({ mulai, setiap }: Pick<Jadwal, 'mulai' | 'setiap'>, n: number) {
  if (setiap === 'minggu') return geserHari(mulai, 7 * n);
  const [th, bl, tg] = mulai.split('-').map(Number);
  const bulan = bl - 1 + n * (setiap === 'tahun' ? 12 : 1);
  const terakhir = new Date(Date.UTC(th, bulan + 1, 0)).getUTCDate();
  return iso(Date.UTC(th, bulan, Math.min(tg, terakhir)));
}
export function jatuhTempo(j: Pick<Jadwal, 'mulai' | 'setiap'>, sampai: string) {
  const isi: string[] = [];
  for (let n = 0, t = keN(j, 0); t <= sampai; t = keN(j, ++n)) isi.push(t);
  return isi;
}

/** Yang belum dicatat atau dilewati sampai tanggal itu, yang paling lama di atas. Konfirmasi di antrean ikut dihitung. */
export function belumDicatat({ berulang = [], transaksi }: Data, sampai: string): JatuhTempo[] {
  const sudah = new Set(transaksi.map((t) => t.berulangId && `${t.berulangId}/${t.jatuhTempo}`));
  return berulang.flatMap((jadwal) => jatuhTempo(jadwal, sampai)
    .filter((t) => !jadwal.selesai.includes(t) && !sudah.has(`${jadwal.id}/${t}`)).map((tanggal) => ({ jadwal, tanggal })))
    .sort((a, b) => a.tanggal.localeCompare(b.tanggal));
}
/** Menunggu konfirmasi: yang sudah jatuh tempo dan yang jatuh tempo besok. */
export const menunggu = (data: Data, kini: string) => belumDicatat(data, geserHari(kini, 1));

/** Jatuh tempo berikutnya yang belum beres, untuk layar jadwal. Selalu ada, karena jadwal tidak punya akhir. */
export function berikutnya(j: Jadwal, data: Data, kini: string) {
  const sampai = geserHari(kini > j.mulai ? kini : j.mulai, 800); // dua tahun lebih, cukup walau tahun depan sudah dicatat
  return belumDicatat({ ...data, berulang: [j] }, sampai)[0]?.tanggal ?? sampai;
}

const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
export const teksSetiap = ({ setiap, mulai }: Pick<Jadwal, 'mulai' | 'setiap'>) =>
  setiap === 'minggu' ? `Setiap ${HARI[new Date(mulai).getUTCDay()]}` : setiap === 'bulan' ? `Setiap tanggal ${Number(mulai.slice(8))}` : `Setiap ${tanggalPendek(mulai)}`;

export function teksJatuh(tanggal: string, kini: string) {
  const n = (Date.parse(tanggal) - Date.parse(kini)) / 86400_000;
  return n === 0 ? 'hari ini' : n === 1 ? 'besok' : n === -1 ? 'kemarin' : tanggalPendek(tanggal);
}
export function uraikanJadwal(j: Jadwal, data: Data) {
  const kategori = data.kategori.find((k) => k.id === j.kategoriId);
  return {
    kategori, judul: j.catatan || kategori?.nama || 'Transaksi berulang',
    uang: `${rupiah(j.nominal)} ${j.jenis === 'masuk' ? 'ke' : 'dari'} ${data.dompet.find((d) => d.id === j.dompetId)?.nama ?? ''}`,
  };
}

/** Jatuh tempo mendatang yang diingatkan HP jam 08.00. shortcut: 60 hari ke depan, paling banyak 50; dijadwalkan ulang setiap aplikasi dibuka. */
export const pengingat = (data: Data, kini: string) =>
  belumDicatat(data, geserHari(kini, 60)).filter((x) => x.tanggal >= kini).slice(0, 50).map(({ jadwal, tanggal }) => {
    const u = uraikanJadwal(jadwal, data);
    return { tanggal, judul: `${u.judul} jatuh tempo hari ini`, isi: `${u.uang}. Ketuk untuk mencatat.` };
  });
