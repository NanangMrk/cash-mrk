import { Ditolak, SesiBerakhir, TidakTerjangkau, type Panggil } from './api.ts';
import { hariIni, periodeLanjut, type Data, type Transaksi } from './catatan.ts';

export type IsiCatatan = Pick<Transaksi, 'nominal' | 'dompetId' | 'tanggal' | 'catatan'> & {
  jenis: 'masuk' | 'keluar' | 'pindah'; dompetTujuanId?: string; kategoriId?: string; berulangId?: string; jatuhTempo?: string;
};
export type Antre = {
  id: string; pemilik: string; dibuat: string; isi: IsiCatatan;
  /** Foto notanya masih di perangkat ini dan dikirim lebih dulu. */
  notaId?: string;
  /** Naik setiap diubah, supaya perubahan di tengah pengiriman ketahuan. */
  versi: number;
  /** Pernah dikirim, jadi mungkin sudah ada di server walau jawabannya tidak sampai. */
  dicoba?: boolean;
  /** Diubah setelah pernah dikirim. */
  diubah?: boolean;
  hapus?: boolean;
  /** Sudah diterima, menunggu data terbaru dari server. */
  terkirim?: boolean;
  /** Alasan server menolak. Tidak dikirim lagi sebelum diperbaiki. */
  ditolak?: string;
};
type Ubah = (id: string, ubah: (lama?: Antre) => Antre | undefined) => Promise<Antre | undefined>;

/** Isian baru untuk catatan yang masih di antrean. Kaitannya dengan jadwal berulang tetap, supaya jatuh temponya tidak dicatat dua kali. */
export const denganIsi = (a: Antre, isi: IsiCatatan): Antre => ({
  ...a, isi: a.isi.berulangId ? { ...isi, berulangId: a.isi.berulangId, jatuhTempo: a.isi.jatuhTempo } : isi,
  versi: a.versi + 1, diubah: a.dicoba, terkirim: false, ditolak: undefined,
});
/** Yang belum pernah dikirim langsung dibuang. Selain itu server harus ikut diberi tahu. */
export const dihapus = (a: Antre): Antre | undefined => (a.dicoba ? { ...a, hapus: true, versi: a.versi + 1, terkirim: false, ditolak: undefined } : undefined);

/** Menghasilkan nama anggota lain yang lebih dulu mengonfirmasi jatuh tempo yang sama; catatan yang kalah cepat tidak dibuat.
 *  Mengirim satu per satu, yang lama dulu. Berhenti kalau server tidak terjangkau; yang ditolak tidak menahan yang lain. */
export async function kirimAntrean(antrean: Antre[], ubah: Ubah, panggil: Panggil, kirimFoto: (notaId: string) => Promise<boolean> = async () => false) {
  const didahului: string[] = [];
  for (const { id } of antrean) {
    // Ditandai sebelum dikirim: kalau aplikasi mati di tengah jalan, catatan ini dianggap mungkin sudah sampai.
    let a: Antre | undefined;
    await ubah(id, (x) => {
      a = x && !x.terkirim && !x.ditolak ? { ...x, dicoba: true } : undefined;
      return a ?? x;
    });
    if (!a) continue;
    const { versi, isi, hapus, diubah, notaId } = a;
    let ditolak: string | undefined;
    try {
      if (hapus) await panggil(`transaksi/${id}/hapus`, {});
      else {
        const adaFoto = notaId && await kirimFoto(notaId); // kalau fotonya hilang, catatannya tetap dikirim
        const { sudahAda, sudahDicatat } = await panggil<{ sudahAda?: boolean; sudahDicatat?: string }>('transaksi', { id, ...isi, ...(adaFoto && { notaId }) });
        if (sudahDicatat) didahului.push(sudahDicatat);
        if (sudahAda && diubah) await panggil(`transaksi/${id}`, isi);
      }
    } catch (e) {
      if (e instanceof SesiBerakhir) throw e;
      if (e instanceof Ditolak && e.status === 400) ditolak = e.message;
      else if (e instanceof TidakTerjangkau && !e.status) throw e;
      else continue; // server menjawab tetapi sedang terganggu: catatan ini dicoba lagi nanti
    }
    await ubah(id, (x) => {
      if (!x) return x;
      // Diubah saat sedang dikirim: kiriman tadi sudah basi, kirim lagi isi yang baru.
      if (x.versi !== versi) return { ...x, diubah: true };
      // Hapus yang ditolak berarti catatannya memang tidak ada di server.
      if (hapus) return { ...x, terkirim: true };
      return ditolak ? { ...x, ditolak } : { ...x, terkirim: true };
    });
  }
  return didahului;
}

/** Data server ditambah antrean, seperti kalau semuanya sudah sampai. Juga memajukan bulan bila berganti saat offline. */
export function gabung(data: Data, antrean: Antre[], kini = hariIni()): Data {
  let { periode, periodeLalu, awalBulan } = data;
  while (kini > periode.selesai) {
    periodeLalu = periode;
    periode = periodeLanjut(periode, awalBulan.berikutnya);
    awalBulan = { ...awalBulan, sekarang: awalBulan.berikutnya };
  }
  const saldo = new Map(data.dompet.map((d) => [d.id, d.saldo]));
  const tambah = (id: string | null | undefined, n: number) => { if (id && saldo.has(id)) saldo.set(id, saldo.get(id)! + n); };
  const hitung = (t: Transaksi, arah: 1 | -1) => {
    tambah(t.dompetId, arah * (t.jenis === 'keluar' || t.jenis === 'pindah' ? -t.nominal : t.nominal));
    if (t.jenis === 'pindah') tambah(t.dompetTujuanId, arah * t.nominal);
  };
  const semua = new Map(data.transaksi.map((t) => [t.id, t]));
  for (const a of antrean) {
    const diServer = semua.get(a.id);
    if (diServer) hitung(diServer, -1);
    semua.delete(a.id);
    if (a.hapus) continue;
    const t: Transaksi = {
      ...a.isi, id: a.id, dompetTujuanId: a.isi.dompetTujuanId ?? null, kategoriId: a.isi.kategoriId ?? null,
      oleh: data.user.name, milikku: true, dibuat: a.dibuat, belumTerkirim: !a.terkirim, ditolak: a.ditolak, notaId: a.notaId ?? diServer?.notaId,
    };
    hitung(t, 1);
    semua.set(a.id, t);
  }
  return {
    ...data, periode, periodeLalu, awalBulan,
    dompet: data.dompet.map((d) => ({ ...d, saldo: saldo.get(d.id)! })),
    transaksi: antrean.length ? [...semua.values()].sort((a, b) => b.tanggal.localeCompare(a.tanggal) || b.dibuat.localeCompare(a.dibuat)) : data.transaksi,
  };
}

export type StatusServer = 'Memeriksa…' | 'Tersambung' | 'Offline';
/** `waktu`: kapan data terakhir diambil dari server. */
export type Sinkron = { status: StatusServer; belum: number; ditolak: number; waktu?: string; /** Nota yang belum dicatat, hanya ada di perangkat ini. */ nota?: number };
export function teksSinkron({ status, belum, ditolak }: Sinkron) {
  if (status === 'Offline') return belum ? `Offline · ${belum} belum terkirim` : 'Offline';
  if (ditolak) return `${ditolak} perlu diperbaiki`;
  return belum ? 'Mengirim…' : status === 'Tersambung' ? 'Tersinkron' : status;
}
