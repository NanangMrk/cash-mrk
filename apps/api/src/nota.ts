import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Express } from 'express';
import { IsianSalah } from './akun.ts';
import { FOLDER_DATA } from './berkas.ts';
import { angka, POLA_UUID, type Bagi } from './catatan.ts';
import { db } from './db.ts';
import { bacaNota, bisaBaca } from './pembaca.ts';

/** Hasil baca yang sama untuk semua mesin. Yang tidak terbaca null, bukan tebakan (PRD 5.3). */
export type HasilNota = {
  toko: string | null; tanggal: string | null; total: number | null; diskon: number; biaya: number;
  item: { nama: string; jumlah: number | null; harga: number | null; subtotal: number }[];
};

const FOLDER = join(FOLDER_DATA, 'nota');
const berkas = (id: string) => join(FOLDER, `${id}.jpg`);

export function bacaJpeg(foto: unknown) {
  const jpeg = Buffer.from(typeof foto === 'string' ? foto.replace(/^data:image\/jpeg;base64,/, '') : '', 'base64');
  if (jpeg.length < 100 || jpeg.readUIntBE(0, 3) !== 0xffd8ff) throw new IsianSalah('Fotonya tidak bisa dibuka. Coba foto lagi.');
  return jpeg;
}

/** Nota yang tidak pernah dicatat: baris dan fotonya dihapus. HP mengirim ulang bila ternyata masih menyimpannya. */
async function buang(where: { id: string; createdById: string } | { createdAt: { lt: Date } }) {
  const ids = (await db.receipt.findMany({ where: { ...where, transactionId: null }, select: { id: true } })).map((n) => n.id);
  for (const id of ids) {
    const dibuang = await db.$transaction(async (t) => {
      if (!(await t.receipt.count({ where: { id, transactionId: null } }))) return false;
      await t.receiptItem.deleteMany({ where: { receiptId: id } });
      await t.receipt.delete({ where: { id } });
      return true;
    });
    if (dibuang) rmSync(berkas(id), { force: true });
  }
}
export const buangNotaLama = () => buang({ createdAt: { lt: new Date(Date.now() - 30 * 86400_000) } });

/** Nota yang boleh ditempelkan ke catatan baru. */
export async function bacaIdNota(x: unknown, userId: string) {
  const n = typeof x === 'string' ? await db.receipt.findUnique({ where: { id: x } }) : null;
  if (!n || n.createdById !== userId) throw new IsianSalah('Foto notanya belum sampai. Simpan lagi, ya.');
  if (n.transactionId) throw new IsianSalah('Nota ini sudah dicatat.');
  return n.id;
}

export function pasangNota(app: Express, bagi: Bagi) {
  /** Kiriman ulang tidak mengubah apa-apa. */
  app.post('/api/nota', bagi('semua', async (req, _res, d) => {
    const { id, foto } = req.body ?? {};
    if (typeof id !== 'string' || !POLA_UUID.test(id)) throw new IsianSalah('ID nota tidak dikenali.');
    const jpeg = bacaJpeg(foto);
    const ada = await db.receipt.findUnique({ where: { id } });
    if (ada && ada.createdById !== d.userId) throw new IsianSalah('ID nota sudah dipakai.');
    if (ada) return;
    mkdirSync(FOLDER, { recursive: true });
    // Berkasnya utuh dulu, baru dicatat di database.
    const sementara = `${berkas(id)}.${randomUUID()}`;
    writeFileSync(sementara, jpeg, { flush: true });
    renameSync(sementara, berkas(id));
    await db.receipt.upsert({ where: { id }, create: { id, createdById: d.userId }, update: {} });
  }));

  app.post('/api/nota/:id/buang', bagi('semua', async (req, _res, d) => buang({ id: req.params.id, createdById: d.userId })));

  // Permintaan kedua untuk nota yang sama menunggu yang pertama, supaya tidak dibayar dua kali.
  const sedangDibaca = new Map<string, Promise<HasilNota | null>>();

  /** Nota yang sudah pernah dibaca tidak dibaca ulang. Penyedia yang gagal dihubungi tidak menandai notanya. */
  app.post('/api/nota/:id/baca', bagi('semua', async (req, _res, d) => {
    const n = await db.receipt.findUnique({ where: { id: req.params.id } });
    if (!n || n.createdById !== d.userId) throw new IsianSalah('Nota itu tidak ditemukan.');
    if (n.status !== 'baru') return { hasil: await hasilNota(n.id) };
    if (!sedangDibaca.has(n.id)) sedangDibaca.set(n.id, baca(n.id).finally(() => sedangDibaca.delete(n.id)));
    return { hasil: await sedangDibaca.get(n.id)! };
  }));

  async function baca(id: string) {
    if (!(await bisaBaca())) throw new IsianSalah('Baca nota sedang tidak aktif.');
    const { mesin, hasil } = await bacaNota(readFileSync(berkas(id)));
    const rupiah = (x: number | null) => (x === null ? null : BigInt(x));
    // Hanya kalau masih "baru", supaya dua permintaan bersamaan tidak menggandakan itemnya.
    await db.$transaction(async (t) => {
      const { count } = await t.receipt.updateMany({
        where: { id, status: 'baru' },
        data: {
          engine: mesin, status: hasil ? 'terbaca' : 'gagal', raw: hasil && JSON.stringify(hasil),
          store: hasil?.toko, date: hasil?.tanggal, total: rupiah(hasil?.total ?? null), discount: BigInt(hasil?.diskon ?? 0), fee: BigInt(hasil?.biaya ?? 0),
        },
      });
      if (count && hasil) await t.receiptItem.createMany({
        data: hasil.item.map((x) => ({ receiptId: id, name: x.nama, quantity: x.jumlah, price: rupiah(x.harga), subtotal: BigInt(x.subtotal) })),
      });
    });
    return (await db.receipt.count({ where: { id } })) ? hasilNota(id) : null; // bisa saja dibuang selagi dibaca
  }

  async function hasilNota(id: string): Promise<HasilNota | null> {
    const n = await db.receipt.findUniqueOrThrow({ where: { id }, include: { items: { orderBy: { id: 'asc' } } } });
    if (n.status !== 'terbaca') return null;
    const rupiah = (x: bigint | null) => (x === null ? null : angka(x));
    return {
      toko: n.store, tanggal: n.date, total: rupiah(n.total), diskon: angka(n.discount), biaya: angka(n.fee),
      item: n.items.map((x) => ({ nama: x.name, jumlah: x.quantity, harga: rupiah(x.price), subtotal: angka(x.subtotal) })),
    };
  }

  /** Dipakai perangkat untuk bertanya apakah fotonya sudah sampai. */
  app.get('/api/nota/:id', bagi('semua', async (req, _res, d) => ({
    ada: (await db.receipt.count({ where: { id: req.params.id, createdById: d.userId } })) > 0,
  })));

  /** Lewat JSON, bukan <img src>, supaya token tidak pernah ada di alamat. Yang belum dicatat hanya untuk pemotretnya. */
  app.get('/api/nota/:id/foto', bagi('semua', async (req, _res, d) => {
    const n = await db.receipt.findUnique({ where: { id: req.params.id } });
    if (!n || (!n.transactionId && n.createdById !== d.userId) || !existsSync(berkas(n.id))) throw new IsianSalah('Foto nota itu tidak ditemukan.');
    return { foto: `data:image/jpeg;base64,${readFileSync(berkas(n.id), 'base64')}`, hasil: await hasilNota(n.id) };
  }));
}
