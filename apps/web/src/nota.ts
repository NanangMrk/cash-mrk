import { hariIni, tanggalPendek, type Data } from './catatan.ts';

/** Hasil baca dari server. Yang tidak terbaca null. */
export type HasilNota = {
  toko: string | null; tanggal: string | null; total: number | null; diskon: number; biaya: number;
  item: { nama: string; jumlah: number | null; harga: number | null; subtotal: number }[];
};
/** Foto di perangkat ini, sampai catatannya ada di server. */
export type Nota = {
  id: string; dibuat: string; foto: string;
  /** Bisa diperiksa: sudah dibaca, gagal dibaca, atau diisi manual. */
  siap: boolean;
  hasil?: HasilNota; gagal?: boolean;
  /** Catatannya sudah di antrean. */
  dicatat?: boolean;
};

/** Selisih item dengan total. 0 berarti cocok; undefined kalau tidak bisa dihitung. */
export function selisihNota(h: HasilNota | undefined, total: number) {
  if (!h?.item.length || !total) return undefined;
  return h.item.reduce((n, x) => n + x.subtotal, 0) - h.diskon + h.biaya - total;
}

/** Catatan lain dengan toko, tanggal, dan total yang sama (PRD 5.3). */
export const kembarannya = (data: Data, x: { toko: string; tanggal: string; total: number }) =>
  data.transaksi.find((t) => t.jenis === 'keluar' && t.tanggal === x.tanggal && t.nominal === x.total
    && t.catatan.trim().toLowerCase() === x.toko.trim().toLowerCase() && (t.notaId || t.catatan));

export const tanggalFoto = (n: Pick<Nota, 'dibuat'>) => new Date(n.dibuat).toLocaleDateString('sv-SE', { timeZone: 'Asia/Jakarta' });

/** Untuk kartu di Beranda. Yang sudah bisa diperiksa didahulukan. */
export function ringkasNota(nota: Nota[], kini = hariIni()) {
  const n = nota.find((x) => x.siap) ?? nota[0];
  if (!n) return undefined;
  const t = tanggalFoto(n);
  return {
    id: n.id,
    judul: n.siap ? `${nota.filter((x) => x.siap).length} nota perlu diperiksa` : `${nota.length} nota menunggu dibaca`,
    keterangan: n.hasil?.toko ?? `Difoto ${t === kini ? 'hari ini' : tanggalPendek(t)}`,
  };
}

/** Makin besar makin tajam: rata-rata kuadrat beda terang antar piksel yang bersebelahan. `piksel` berisi RGBA. */
export function ketajaman({ data, width }: { data: ArrayLike<number>; width: number }) {
  let n = 0;
  for (let i = 1; i < data.length - width * 4; i += 4) n += (data[i] - data[i + 4]) ** 2 + (data[i] - data[i + width * 4]) ** 2; // hijau saja cukup
  return n / (data.length / 4);
}

/** Foto dikecilkan jadi JPEG paling besar 4 megapiksel. Nota panjang tetap terbaca karena dibatasi luasnya, bukan tingginya. */
export async function kecilkan(berkas: Blob) {
  const g = await createImageBitmap(berkas, { imageOrientation: 'from-image' });
  const skala = Math.min(1, 4000 / Math.max(g.width, g.height), Math.sqrt(4e6 / (g.width * g.height)));
  const k = document.createElement('canvas');
  k.width = Math.round(g.width * skala);
  k.height = Math.round(g.height * skala);
  const c = k.getContext('2d')!;
  c.fillStyle = '#fff'; // PNG tembus pandang
  c.fillRect(0, 0, k.width, k.height);
  c.drawImage(g, 0, 0, k.width, k.height);
  g.close();
  return k.toDataURL('image/jpeg', 0.82);
}

/** Gambar pilihan pengguna untuk ikon dompet: seluruhnya masuk kotak 160 px, sisanya putih. */
export async function ikonKotak(berkas: Blob) {
  const g = await createImageBitmap(berkas, { imageOrientation: 'from-image' });
  const k = document.createElement('canvas');
  k.width = k.height = 160;
  const skala = 160 / Math.max(g.width, g.height);
  const [l, t] = [g.width * skala, g.height * skala];
  const c = k.getContext('2d')!;
  c.fillStyle = '#fff';
  c.fillRect(0, 0, 160, 160);
  c.imageSmoothingQuality = 'high';
  c.drawImage(g, (160 - l) / 2, (160 - t) / 2, l, t);
  g.close();
  return k.toDataURL('image/jpeg', 0.85) as `data:image/jpeg;base64,${string}`;
}
