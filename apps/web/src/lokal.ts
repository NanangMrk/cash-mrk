import type { Data } from './catatan.ts';
import type { Antre } from './antrean.ts';
import type { Nota } from './nota.ts';

/** Data di perangkat (IndexedDB). Tiap catatan antrean punya barisnya sendiri, supaya dua tab tidak saling menimpa. */
export type Tersimpan = { data: Data; waktu: string };

let db: Promise<IDBDatabase> | undefined;
const buka = () => db ??= new Promise<IDBDatabase>((ya, gagal) => {
  const r = indexedDB.open('cashflow', 1);
  r.onupgradeneeded = () => {
    r.result.createObjectStore('data');
    r.result.createObjectStore('antrean', { keyPath: 'id' });
  };
  r.onsuccess = () => {
    r.result.onclose = () => { db = undefined; };
    ya(r.result);
  };
  r.onerror = () => { db = undefined; gagal(r.error); };
});

/** Selesai setelah transaksinya benar-benar tertulis, bukan sekadar diminta. */
async function kerjakan<T>(toko: 'data' | 'antrean', mode: IDBTransactionMode, kerja: (s: IDBObjectStore, hasil: (x: T) => void, t: IDBTransaction) => void) {
  const t = (await buka()).transaction(['data', 'antrean'], mode, { durability: 'strict' });
  return new Promise<T>((ya, gagal) => {
    let nilai: T;
    t.oncomplete = () => ya(nilai);
    t.onabort = t.onerror = () => gagal(t.error);
    kerja(t.objectStore(toko), (x) => { nilai = x; }, t);
  });
}

export const bacaData = (pemilik: string) => kerjakan<Tersimpan | undefined>('data', 'readonly', (s, hasil) => {
  const r = s.get(pemilik);
  r.onsuccess = () => hasil(r.result);
});
export const simpanData = (pemilik: string, isi: Tersimpan) => kerjakan<void>('data', 'readwrite', (s) => { s.put(isi, pemilik); });

/** Antrean milik satu orang di satu server, urut waktu dibuat. */
export const bacaAntrean = (pemilik: string) => kerjakan<Antre[]>('antrean', 'readonly', (s, hasil) => {
  const r = s.getAll();
  r.onsuccess = () => hasil((r.result as Antre[]).filter((a) => a.pemilik === pemilik).sort((a, b) => a.dibuat.localeCompare(b.dibuat)));
});

/** Baca lalu tulis dalam satu transaksi. `ubah` mengembalikan isi baru, atau undefined untuk membuangnya. Menghasilkan isi sebelumnya. */
export const ubahAntre = (id: string, ubah: (lama?: Antre) => Antre | undefined) => kerjakan<Antre | undefined>('antrean', 'readwrite', (s, hasil) => {
  const r = s.get(id);
  r.onsuccess = () => {
    const lama = r.result as Antre | undefined;
    const baru = ubah(lama);
    hasil(lama);
    if (baru) s.put(baru);
    else if (lama) s.delete(id);
  };
});

/** Foto nota ikut di toko `data`, supaya database di HP yang sudah ada tidak perlu naik versi. */
const kunciNota = (pemilik: string, id = '') => `nota/${pemilik}/${id}`;
const semuaNota = (pemilik: string) => IDBKeyRange.bound(kunciNota(pemilik), kunciNota(pemilik, '\uffff'));

export const bacaSemuaNota = (pemilik: string) => kerjakan<Nota[]>('data', 'readonly', (s, hasil) => {
  const r = s.getAll(semuaNota(pemilik));
  r.onsuccess = () => hasil((r.result as Nota[]).sort((a, b) => a.dibuat.localeCompare(b.dibuat)));
});
/** Seperti `ubahAntre`, untuk nota. */
export const ubahNota = (pemilik: string, id: string, ubah: (lama?: Nota) => Nota | undefined) => kerjakan<void>('data', 'readwrite', (s) => {
  const r = s.get(kunciNota(pemilik, id));
  r.onsuccess = () => {
    const baru = ubah(r.result as Nota | undefined);
    if (baru) s.put(baru, kunciNota(pemilik, id));
    else if (r.result) s.delete(kunciNota(pemilik, id));
  };
});
/** Catatan dan tanda di notanya tertulis bersamaan. Menyimpan dua kali tidak menambah apa-apa. */
export const catatNota = (a: Antre & { notaId: string }) => kerjakan<void>('data', 'readwrite', (s, _, t) => {
  const r = s.get(kunciNota(a.pemilik, a.notaId));
  r.onsuccess = () => {
    const n = r.result as Nota | undefined;
    if (n?.dicatat) return;
    if (n) s.put({ ...n, dicatat: true }, kunciNota(a.pemilik, a.notaId));
    t.objectStore('antrean').put(a);
  };
});
/** Membuang foto yang catatannya sudah tidak di antrean: sudah ada di server, atau dibatalkan. */
export const bersihkanNota = (pemilik: string) => kerjakan<void>('data', 'readwrite', (s, _, t) => {
  const antre = t.objectStore('antrean').getAll();
  antre.onsuccess = () => {
    const dipakai = new Set((antre.result as Antre[]).map((a) => a.notaId));
    const r = s.openCursor(semuaNota(pemilik));
    r.onsuccess = () => {
      const c = r.result;
      if (!c) return;
      const n = c.value as Nota;
      if (n.dicatat && !dipakai.has(n.id)) c.delete();
      c.continue();
    };
  };
});

/** Mencatat ambang anggaran yang dicapai dan menghasilkan yang belum pernah dicatat di periode itu, dalam satu transaksi: dua tab tidak memperingatkan dua kali.
 *  Tidak ikut dibuang saat Keluar, supaya masuk lagi tidak mengulang peringatan. Isinya hanya ID kategori. */
export const tandaiAnggaran = (pemilik: string, periode: string, tanda: string[]) => kerjakan<string[]>('data', 'readwrite', (s, hasil) => {
  const kunci = `peringatan/${pemilik}`;
  const r = s.get(kunci);
  r.onsuccess = () => {
    const lama = r.result as { periode: string; tanda: string[] } | undefined;
    const sudah = lama?.periode === periode ? lama.tanda : [];
    const baru = tanda.filter((t) => !sudah.includes(t));
    if (baru.length) s.put({ periode, tanda: [...sudah, ...baru] }, kunci);
    hasil(baru);
  };
});

/** Saat Keluar. */
export async function hapusLokal(pemilik: string) {
  for (const a of await bacaAntrean(pemilik)) await ubahAntre(a.id, () => undefined);
  await kerjakan<void>('data', 'readwrite', (s) => { s.delete(pemilik); s.delete(semuaNota(pemilik)); });
}
