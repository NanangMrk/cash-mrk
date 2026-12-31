import { randomUUID } from 'node:crypto';
import type { Express, Request, RequestHandler, Response } from 'express';
import { IsianSalah } from './akun.ts';
import { db } from './db.ts';
import { apkTerbaru } from './rilis.ts';
import { bacaIdNota } from './nota.ts';
import { bisaBaca } from './pembaca.ts';
import { geserBulan, periodeNama, periodeSaat, tanggalMulai, type Aturan } from './periode.ts';
import type { Prisma, User } from './generated/client.ts';

export type Perangkat = { id: string; userId: string; user: User };
export type Bagi = (peran: 'semua' | 'admin', kerja: (req: Request<{ id: string }>, res: Response, d: Perangkat) => Promise<unknown>) => RequestHandler<{ id: string }>;

export const POLA_UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const NOMINAL_MAKS = 99_999_999_999;
const HEWAN = ['ayam', 'gajah', 'ikan', 'gopay', 'dana', 'shopeepay', 'ovo', 'linkaja', 'bank', 'dbs', 'bca', 'jago', 'mandiri'];
/** Gambar pilihan pengguna, sudah dikecilkan di perangkat. Hanya JPEG, supaya tidak ada SVG berisi skrip. */
const GAMBAR_SENDIRI = /^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/;
const IKON = ['makan', 'belanja-dapur', 'belanja-campur', 'transport', 'listrik-air', 'internet-pulsa', 'rumah',
  'kesehatan', 'pendidikan', 'hiburan', 'sosial', 'lain-lain', 'gaji'];

export const tanggalJakarta = (t = Date.now()) => new Date(t).toLocaleDateString('sv-SE', { timeZone: 'Asia/Jakarta' });

/** BigInt dari database ke angka JSON. Aman sampai 9.007 triliun rupiah; lebih dari itu gagal, bukan dibulatkan. */
export function angka(n: bigint) {
  const x = Number(n);
  if (!Number.isSafeInteger(x)) throw new Error('Nominal melebihi batas angka JSON');
  return x;
}

function bacaNama(x: unknown, maks: number) {
  const nama = typeof x === 'string' ? x.trim() : '';
  if (!nama || nama.length > maks) throw new IsianSalah(`Isi nama, paling panjang ${maks} huruf.`);
  return nama;
}
function bacaPilihan(x: unknown, pilihan: string[], pesan: string) {
  if (typeof x !== 'string' || !pilihan.includes(x)) throw new IsianSalah(pesan);
  return x;
}
function bacaIkonDompet(x: unknown) {
  if (typeof x !== 'string' || !x.startsWith('data:')) return bacaPilihan(x, HEWAN, 'Pilih ikonnya dulu.');
  if (x.length > 40_000 || !GAMBAR_SENDIRI.test(x)) throw new IsianSalah('Gambarnya tidak bisa dipakai. Pilih gambar lain.');
  return x;
}
function bacaRupiah(x: unknown, min: number) {
  if (typeof x !== 'number' || !Number.isInteger(x) || x < min || x > NOMINAL_MAKS)
    throw new IsianSalah(min ? 'Isi nominalnya dulu.' : 'Nominalnya tidak dikenali.');
  return BigInt(x);
}
function bacaHari(x: unknown) {
  if (typeof x !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(x) || Number.isNaN(Date.parse(x))
    || new Date(x).toISOString().slice(0, 10) !== x || x < '2000-01-01') throw new IsianSalah('Tanggalnya tidak dikenali.');
  return x;
}
function bacaTanggal(x: unknown) {
  const hari = bacaHari(x);
  if (hari > tanggalJakarta()) throw new IsianSalah('Tanggalnya belum terjadi.');
  return hari;
}

/** Saldo semua dompet: saldo awal ditambah semua transaksi yang tidak dihapus. */
async function hitungSaldo(t: Prisma.TransactionClient) {
  const hidup = { deletedAt: null };
  const [dompet, keluarMasuk, pindahan] = await Promise.all([
    t.wallet.findMany({ orderBy: { position: 'asc' } }),
    t.transaction.groupBy({ by: ['walletId', 'kind'], where: hidup, _sum: { amount: true } }),
    t.transaction.groupBy({ by: ['toWalletId'], where: { ...hidup, kind: 'pindah' }, _sum: { amount: true } }),
  ]);
  const saldo = new Map(dompet.map((d) => [d.id, d.openingBalance]));
  const tambah = (id: string, n: bigint) => saldo.set(id, saldo.get(id)! + n);
  for (const g of keluarMasuk) {
    const n = g._sum.amount ?? 0n;
    tambah(g.walletId, g.kind === 'keluar' || g.kind === 'pindah' ? -n : n);
  }
  for (const g of pindahan) tambah(g.toWalletId!, g._sum.amount ?? 0n);
  return dompet.map((d) => ({ ...d, saldo: saldo.get(d.id)! }));
}

const PENCATAT = { createdBy: { select: { name: true } }, receipt: { select: { id: true } } } as const;
const keJson = (t: Prisma.TransactionGetPayload<{ include: typeof PENCATAT }>, userId: string) => ({
  id: t.id, jenis: t.kind, nominal: angka(t.amount), dompetId: t.walletId, dompetTujuanId: t.toWalletId,
  kategoriId: t.categoryId, tanggal: t.date, catatan: t.note, oleh: t.createdBy.name,
  milikku: t.createdById === userId, dibuat: t.createdAt, notaId: t.receipt?.id ?? null,
  berulangId: t.recurringId, jatuhTempo: t.dueDate,
});

/** Lama catatan terhapus masih bisa dipulihkan (PRD 5.4). Sesudahnya tetap tersimpan, hanya tidak ditawarkan. */
const MASA_PULIH = 30 * 86400_000;

/** Memeriksa isian transaksi. `lama` diisi saat mengubah, supaya dompet yang sudah diarsipkan tetap boleh dipakai. */
async function bacaTransaksi(isi: Record<string, unknown>, lama?: { walletId: string; toWalletId: string | null; categoryId: string | null }) {
  const kind = bacaPilihan(isi.jenis, ['masuk', 'keluar', 'pindah'], 'Jenis catatannya tidak dikenali.');
  const amount = bacaRupiah(isi.nominal, 1);
  const date = bacaTanggal(isi.tanggal);
  const note = typeof isi.catatan === 'string' ? isi.catatan.trim() : '';
  if (note.length > 100) throw new IsianSalah('Catatannya paling panjang 100 huruf.');

  async function dompet(id: unknown) {
    const d = typeof id === 'string' ? await db.wallet.findUnique({ where: { id } }) : null;
    if (!d) throw new IsianSalah('Pilih dompetnya dulu.');
    if (d.archived && d.id !== lama?.walletId && d.id !== lama?.toWalletId) throw new IsianSalah(`Dompet ${d.name} sudah diarsipkan. Pilih dompet lain.`);
    return d.id;
  }
  const walletId = await dompet(isi.dompetId);
  if (kind === 'pindah') {
    const toWalletId = await dompet(isi.dompetTujuanId);
    if (toWalletId === walletId) throw new IsianSalah('Pilih dua dompet yang berbeda.');
    return { kind, amount, date, note, walletId, toWalletId, categoryId: null };
  }
  const k = typeof isi.kategoriId === 'string' ? await db.category.findUnique({ where: { id: isi.kategoriId } }) : null;
  if (!k || k.kind !== kind) throw new IsianSalah('Pilih kategorinya dulu.');
  if (k.archived && k.id !== lama?.categoryId) throw new IsianSalah(`Kategori ${k.name} sudah diarsipkan. Pilih kategori lain.`);
  return { kind, amount, date, note, walletId, toWalletId: null, categoryId: k.id };
}

/** Jadwal yang masih dipakai. `selesai`: jatuh tempo yang sudah dicatat atau dilewati; sisanya dihitung di perangkat supaya jalan saat offline. */
async function jadwalBerulang() {
  const [aturan, dicatat] = await Promise.all([
    db.recurringRule.findMany({ where: { archived: false }, include: { skips: true }, orderBy: { startDate: 'asc' } }),
    db.transaction.findMany({ where: { deletedAt: null, recurringId: { not: null } }, select: { recurringId: true, dueDate: true } }),
  ]);
  return aturan.map((a) => ({
    id: a.id, jenis: a.kind, nominal: angka(a.amount), dompetId: a.walletId, kategoriId: a.categoryId, catatan: a.note, setiap: a.every, mulai: a.startDate,
    selesai: [...a.skips.map((s) => s.dueDate), ...dicatat.filter((t) => t.recurringId === a.id).map((t) => t.dueDate!)],
  }));
}

/** Periode paling awal yang ada catatannya. */
async function bulanPertama(aturan: Aturan[]) {
  const { _min } = await db.transaction.aggregate({ _min: { date: true }, where: { deletedAt: null } });
  return _min.date ? periodeSaat(aturan, _min.date).nama : undefined;
}

/** Batas per kategori yang berlaku di periode `nama`: baris terbaru yang tidak lebih baru dari periode itu. */
export async function anggaranSaat(nama: string) {
  const baris = await db.budget.findMany({ where: { fromPeriod: { lte: nama }, category: { archived: false } }, orderBy: { fromPeriod: 'asc' } });
  return [...new Map(baris.map((b) => [b.categoryId, angka(b.amount)]))].filter(([, batas]) => batas).map(([kategoriId, batas]) => ({ kategoriId, batas }));
}

export function pasangCatatan(app: Express, bagi: Bagi, ringkas: (u: User) => object) {
  /** Semua yang dibutuhkan layar utama, sekaligus. Transaksi 90 hari terakhir (PRD 5.4). */
  app.get('/api/data', bagi('semua', async (_req, _res, d) => {
    const kini = tanggalJakarta();
    const [dompet, kategori, aturan, transaksi] = await Promise.all([
      hitungSaldo(db),
      db.category.findMany({ orderBy: { position: 'asc' } }),
      db.periodRule.findMany(),
      db.transaction.findMany({
        where: { deletedAt: null, date: { gte: tanggalJakarta(Date.now() - 90 * 86400_000) } },
        orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
        include: PENCATAT,
      }),
    ]);
    const periode = periodeSaat(aturan, kini);
    return {
      periodeLalu: periodeNama(aturan, geserBulan(periode.nama, -1)), bulanPertama: await bulanPertama(aturan),
      user: ringkas(d.user),
      periode,
      awalBulan: { sekarang: tanggalMulai(aturan, periode.nama), berikutnya: tanggalMulai(aturan, geserBulan(periode.nama, 1)) },
      dompet: dompet.map((w) => ({
        id: w.id, nama: w.name, hewan: w.animal, saldoAwal: angka(w.openingBalance), saldo: angka(w.saldo), arsip: w.archived,
      })),
      kategori: kategori.map((k) => ({ id: k.id, nama: k.name, ikon: k.icon, jenis: k.kind, arsip: k.archived })),
      transaksi: transaksi.map((t) => keJson(t, d.userId)),
      anggaran: await anggaranSaat(periode.nama),
      berulang: await jadwalBerulang(),
      apk: apkTerbaru()?.versi ?? null,
      bacaNota: await bisaBaca(),
    };
  }));

  /** Pengeluaran satu periode dan periode sebelumnya, untuk bulan yang sudah tidak ada di perangkat. Hitungannya di web. */
  app.get('/api/laporan/:id', bagi('semua', async (req, _res, d) => {
    const nama = req.params.id;
    const aturan = await db.periodRule.findMany();
    if (!/^20\d\d-(0[1-9]|1[0-2])$/.test(nama) || nama > periodeSaat(aturan, tanggalJakarta()).nama) throw new IsianSalah('Bulannya tidak dikenali.');
    const [periode, sebelum, pertama] = [periodeNama(aturan, nama), periodeNama(aturan, geserBulan(nama, -1)), await bulanPertama(aturan)];
    const transaksi = await db.transaction.findMany({
      where: { deletedAt: null, kind: 'keluar', date: { gte: sebelum.mulai, lte: periode.selesai } },
      orderBy: [{ date: 'desc' }, { createdAt: 'desc' }], include: PENCATAT,
    });
    return { periode, lalu: pertama && pertama < nama ? sebelum : undefined, transaksi: transaksi.map((t) => keJson(t, d.userId)) };
  }));

  app.post('/api/transaksi', bagi('semua', async (req, _res, d) => {
    const id = String(req.body?.id ?? '').toLowerCase();
    if (!POLA_UUID.test(id)) throw new IsianSalah('ID catatan tidak dikenali.');
    // Pengiriman ulang: catatan yang sudah ada tidak diubah, juga kalau sudah dihapus.
    const sudahAda = async () => {
      const ada = await db.transaction.findUnique({ where: { id } });
      if (ada && ada.createdById !== d.userId) throw new IsianSalah('ID catatan sudah dipakai.');
      return !!ada;
    };
    if (await sudahAda()) return { sudahAda: true };
    // Satu jatuh tempo hanya tercatat sekali, siapa pun yang lebih dulu sampai. Dijaga juga oleh indeks unik di database.
    const berulang = req.body.berulangId == null ? undefined : { recurringId: (await jadwalAda(String(req.body.berulangId))).id, dueDate: bacaHari(req.body.jatuhTempo) };
    const sudahDicatat = async () => berulang && (await db.transaction.findFirst({ where: { ...berulang, deletedAt: null }, include: PENCATAT }))?.createdBy.name;
    const oleh = await sudahDicatat();
    if (oleh) return { sudahDicatat: oleh };
    const data = await bacaTransaksi(req.body);
    const receipt = req.body.notaId == null ? undefined : { connect: { id: await bacaIdNota(req.body.notaId, d.userId) } };
    try {
      await db.transaction.create({ data: { ...data, ...berulang, id, createdById: d.userId, receipt } });
    } catch (e) {
      const lebihDulu = await sudahDicatat();
      if (lebihDulu && !(await sudahAda())) return { sudahDicatat: lebihDulu };
      if (!(await sudahAda())) throw e; // dua kiriman yang sama datang bersamaan
      return { sudahAda: true };
    }
  }));

  /** Berlaku mulai periode berikutnya. `sejak` adalah periode yang dilihat admin sebelum menyimpan. */
  app.post('/api/awal-bulan', bagi('admin', async (req) => {
    const startDay = req.body?.tanggal;
    if (!Number.isInteger(startDay) || startDay < 1 || startDay > 28) throw new IsianSalah('Pilih tanggal 1 sampai 28.');
    const fromPeriod = geserBulan(periodeSaat(await db.periodRule.findMany(), tanggalJakarta()).nama, 1);
    if (req.body.sejak !== fromPeriod) throw new IsianSalah('Bulannya sudah berganti. Buka lagi layar ini.');
    await db.periodRule.upsert({ where: { fromPeriod }, create: { fromPeriod, startDay }, update: { startDay } });
  }));

  /** Berlaku mulai periode berjalan; periode sebelumnya tidak berubah. `batas` 0 menghapus. */
  app.post('/api/anggaran/:id', bagi('admin', async (req) => {
    const amount = bacaRupiah(req.body?.batas, 0);
    const k = await kategoriAda(req.params.id);
    if (k.kind !== 'keluar') throw new IsianSalah('Anggaran hanya untuk kategori uang keluar.');
    if (k.archived && amount) throw new IsianSalah(`Kategori ${k.name} sudah diarsipkan.`);
    const fromPeriod = periodeSaat(await db.periodRule.findMany(), tanggalJakarta()).nama;
    await db.budget.upsert({ where: { categoryId_fromPeriod: { categoryId: k.id, fromPeriod } }, create: { categoryId: k.id, fromPeriod, amount }, update: { amount } });
  }));

  async function jadwalAda(id: string) {
    const a = await db.recurringRule.findUnique({ where: { id } });
    if (!a) throw new IsianSalah('Jadwal itu tidak ditemukan.');
    return a;
  }
  /** Membuat atau mengubah jadwal. ID dari perangkat, jadi kiriman ulang tidak membuat jadwal kedua. */
  app.post('/api/berulang/:id', bagi('admin', async (req) => {
    const { id } = req.params;
    if (!POLA_UUID.test(id)) throw new IsianSalah('ID jadwal tidak dikenali.');
    const lama = await db.recurringRule.findUnique({ where: { id } });
    if (lama?.archived) throw new IsianSalah('Jadwal ini sudah dihapus.');
    bacaPilihan(req.body?.jenis, ['masuk', 'keluar'], 'Pilih jenisnya dulu.');
    const { kind, amount, note, walletId, categoryId } = await bacaTransaksi({ ...req.body, tanggal: tanggalJakarta() }, lama ? { ...lama, toWalletId: null } : undefined);
    const every = bacaPilihan(req.body.setiap, ['minggu', 'bulan', 'tahun'], 'Pilih jadwalnya dulu.');
    const startDate = bacaHari(req.body.mulai);
    // Batas ini mencegah tumpukan jatuh tempo lama yang harus dikonfirmasi satu per satu.
    if ((startDate !== lama?.startDate || every !== lama.every) && (startDate < tanggalJakarta(Date.now() - 31 * 86400_000) || startDate > tanggalJakarta(Date.now() + 731 * 86400_000)))
      throw new IsianSalah('Jatuh temponya paling lama 31 hari lalu dan paling jauh 2 tahun lagi.');
    const data = { kind, amount, note, walletId, categoryId: categoryId!, every, startDate };
    await db.recurringRule.upsert({ where: { id }, create: { ...data, id }, update: data });
  }));
  app.post('/api/berulang/:id/hapus', bagi('admin', async (req) => {
    const { id } = await jadwalAda(req.params.id);
    await db.recurringRule.update({ where: { id }, data: { archived: true } });
  }));
  app.post('/api/berulang/:id/lewati', bagi('semua', async (req) => {
    const x = { ruleId: (await jadwalAda(req.params.id)).id, dueDate: bacaHari(req.body?.jatuhTempo) };
    const t = await db.transaction.findFirst({ where: { recurringId: x.ruleId, dueDate: x.dueDate, deletedAt: null }, include: PENCATAT });
    if (t) throw new IsianSalah(`Ini sudah dicatat ${t.createdBy.name}.`);
    await db.recurringSkip.upsert({ where: { ruleId_dueDate: x }, create: x, update: {} });
  }));

  async function bolehUbah(id: string, d: Perangkat) {
    const t = await db.transaction.findUnique({ where: { id } });
    if (!t || t.deletedAt) throw new IsianSalah('Catatan ini sudah dihapus.');
    if (t.createdById !== d.userId && d.user.role !== 'admin') throw new IsianSalah('Kamu hanya bisa mengubah catatanmu sendiri.');
    return t;
  }

  app.post('/api/transaksi/:id', bagi('semua', async (req, _res, d) => {
    const lama = await bolehUbah(req.params.id, d);
    if (lama.kind === 'sesuaikan') throw new IsianSalah('Penyesuaian saldo tidak bisa diubah, hanya dihapus.');
    await db.transaction.update({ where: { id: lama.id }, data: await bacaTransaksi(req.body ?? {}, lama) });
  }));

  app.post('/api/transaksi/:id/hapus', bagi('semua', async (req, _res, d) => {
    const { id } = await bolehUbah(req.params.id, d);
    await db.transaction.update({ where: { id }, data: { deletedAt: new Date() } });
  }));

  app.get('/api/terhapus', bagi('admin', async (_req, _res, d) => {
    const isi = await db.transaction.findMany({
      where: { deletedAt: { gt: new Date(Date.now() - MASA_PULIH) } }, orderBy: { deletedAt: 'desc' }, include: PENCATAT,
    });
    return {
      transaksi: isi.map((t) => ({
        ...keJson(t, d.userId), dihapus: tanggalJakarta(t.deletedAt!.getTime()), sampai: tanggalJakarta(t.deletedAt!.getTime() + MASA_PULIH),
      })),
    };
  }));

  app.post('/api/transaksi/:id/pulihkan', bagi('admin', async (req) => {
    const t = await db.transaction.findUnique({ where: { id: req.params.id }, include: { wallet: true, toWallet: true } });
    if (!t) throw new IsianSalah('Catatan itu tidak ditemukan.');
    if (!t.deletedAt) return; // kiriman ulang
    if (t.deletedAt.getTime() <= Date.now() - MASA_PULIH) throw new IsianSalah('Sudah lewat 30 hari, catatan ini tidak bisa dipulihkan lagi.');
    // Dompet yang diarsipkan selalu berisi Rp0.
    const arsip = [t.wallet, t.toWallet].find((w) => w?.archived);
    if (arsip) throw new IsianSalah(`Dompet ${arsip.name} sedang diarsipkan. Pakai lagi dompetnya dulu, lalu pulihkan.`);
    if (t.recurringId && await db.transaction.count({ where: { recurringId: t.recurringId, dueDate: t.dueDate, deletedAt: null } }))
      throw new IsianSalah('Jatuh tempo ini sudah dicatat lagi, jadi yang ini tidak dipulihkan.');
    await db.transaction.update({ where: { id: t.id }, data: { deletedAt: null } });
  }));

  const urutanBaru = async (m: 'wallet' | 'category') =>
    ((m === 'wallet' ? await db.wallet.aggregate({ _max: { position: true } }) : await db.category.aggregate({ _max: { position: true } }))._max.position ?? 0) + 1;

  const bacaDompet = (isi: Record<string, unknown> = {}) => ({
    name: bacaNama(isi.nama, 20),
    animal: bacaIkonDompet(isi.hewan),
    openingBalance: bacaRupiah(isi.saldoAwal, 0),
  });
  async function dompetAda(id: string) {
    const w = (await hitungSaldo(db)).find((x) => x.id === id);
    if (!w) throw new IsianSalah('Dompet itu tidak ditemukan.');
    return w;
  }

  async function namaDompetBebas(nama: string, kecuali?: string) {
    const semua = await db.wallet.findMany({ where: { archived: false, id: { not: kecuali } } });
    if (semua.some((w) => w.name.toLowerCase() === nama.toLowerCase())) throw new IsianSalah(`Dompet "${nama}" sudah ada.`);
  }

  app.post('/api/dompet', bagi('admin', async (req) => {
    const data = bacaDompet(req.body);
    await namaDompetBebas(data.name);
    await db.wallet.create({ data: { ...data, id: randomUUID(), position: await urutanBaru('wallet') } });
  }));
  app.post('/api/dompet/:id', bagi('admin', async (req) => {
    const { id } = await dompetAda(req.params.id);
    const data = bacaDompet(req.body);
    await namaDompetBebas(data.name, id);
    await db.wallet.update({ where: { id }, data });
  }));
  app.post('/api/dompet/:id/arsip', bagi('admin', async (req) => {
    const w = await dompetAda(req.params.id);
    const archived = req.body?.arsip === true;
    if (archived && w.saldo !== 0n) throw new IsianSalah('Dompet ini masih ada isinya. Pindahkan atau sesuaikan dulu sampai Rp0.');
    if (archived && (await db.wallet.count({ where: { archived: false } })) <= 1) throw new IsianSalah('Harus ada satu dompet yang dipakai.');
    if (!archived) await namaDompetBebas(w.name, w.id);
    await db.wallet.update({ where: { id: w.id }, data: { archived } });
  }));
  /** Mencatat selisih antara saldo di aplikasi dan uang aslinya. Mengirim ulang tidak menambah apa-apa. */
  app.post('/api/dompet/:id/sesuaikan', bagi('admin', async (req, _res, d) => {
    const asli = bacaRupiah(req.body?.saldo, 0);
    await db.$transaction(async (t) => {
      const w = (await hitungSaldo(t)).find((x) => x.id === req.params.id);
      if (!w) throw new IsianSalah('Dompet itu tidak ditemukan.');
      if (asli === w.saldo) return;
      await t.transaction.create({
        data: { id: randomUUID(), kind: 'sesuaikan', amount: asli - w.saldo, walletId: w.id, date: tanggalJakarta(), createdById: d.userId },
      });
    });
  }));

  async function namaBebas(nama: string, kind: string, kecuali?: string) {
    const semua = await db.category.findMany({ where: { kind, archived: false, id: { not: kecuali } } });
    if (semua.some((k) => k.name.toLowerCase() === nama.toLowerCase())) throw new IsianSalah(`Kategori "${nama}" sudah ada.`);
  }
  async function kategoriAda(id: string) {
    const k = await db.category.findUnique({ where: { id } });
    if (!k) throw new IsianSalah('Kategori itu tidak ditemukan.');
    return k;
  }
  const bacaKategori = (isi: Record<string, unknown> = {}) => ({
    name: bacaNama(isi.nama, 24),
    icon: bacaPilihan(isi.ikon, IKON, 'Pilih gambarnya dulu.'),
  });

  app.post('/api/kategori', bagi('semua', async (req) => {
    const data = bacaKategori(req.body);
    const kind = bacaPilihan(req.body.jenis, ['masuk', 'keluar'], 'Pilih jenisnya dulu.');
    await namaBebas(data.name, kind);
    const { id } = await db.category.create({ data: { ...data, kind, id: randomUUID(), position: await urutanBaru('category') } });
    return { id };
  }));
  app.post('/api/kategori/:id', bagi('admin', async (req) => {
    const k = await kategoriAda(req.params.id);
    const data = bacaKategori(req.body);
    await namaBebas(data.name, k.kind, k.id);
    await db.category.update({ where: { id: k.id }, data });
  }));
  app.post('/api/kategori/:id/arsip', bagi('admin', async (req) => {
    const k = await kategoriAda(req.params.id);
    const archived = req.body?.arsip === true;
    if (archived && (await db.category.count({ where: { kind: k.kind, archived: false } })) <= 1) throw new IsianSalah('Harus ada satu kategori yang dipakai.');
    if (!archived) await namaBebas(k.name, k.kind, k.id);
    await db.category.update({ where: { id: k.id }, data: { archived } });
  }));
}
