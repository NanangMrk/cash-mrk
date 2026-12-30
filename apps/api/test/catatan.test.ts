import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';

const folder = mkdtempSync(join(tmpdir(), 'cashflow-uji-'));
process.env.DATA_DIR = folder;
await (await import('../src/siapkan-db.ts')).siapkanDb();
const { db } = await import('../src/db.ts');
const { buatAkun } = await import('../src/akun.ts');
const server = (await (await import('../src/app.ts')).buatApp()).listen(0);
after(async () => {
  server.close();
  await db.$disconnect();
  rmSync(folder, { recursive: true });
});
async function minta(token: string | undefined, jalur: string, body?: object) {
  const r = await fetch(`http://127.0.0.1:${(server.address() as AddressInfo).port}/api/${jalur}`, {
    method: body ? 'POST' : 'GET',
    headers: { 'content-type': 'application/json', ...(token && { authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body),
  });
  return { status: r.status, data: await r.json() };
}
const akun = async (username: string, role: string) => {
  await buatAkun({ name: username, username, role, password: 'sandi-uji-1' });
  return (await minta(undefined, 'login', { username, password: 'sandi-uji-1' })).data.token as string;
};
const [admin, ibu, kakak] = [await akun('ayah', 'admin'), await akun('ibu', 'anggota'), await akun('kakak', 'anggota')];
const data = async () => (await minta(admin, 'data')).data;
const saldo = async () => Object.fromEntries((await data()).dompet.map((d: { id: string; saldo: number }) => [d.id, d.saldo]));
const hariIni = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Jakarta' });
const isi = (x: object = {}) => ({
  id: randomUUID(), jenis: 'keluar', nominal: 50_000, dompetId: 'kas', kategoriId: 'keluar-transport', tanggal: hariIni, catatan: 'Bensin', ...x,
});

test('isi awal: 3 dompet, 12 kategori keluar, 4 masuk, ikon dan celengannya ada', async () => {
  const d = await data();
  assert.deepEqual(d.dompet.map((x: { nama: string }) => x.nama), ['Kas', 'Bank', 'E-wallet']);
  assert.equal(d.kategori.filter((k: { jenis: string }) => k.jenis === 'keluar').length, 12);
  assert.equal(d.kategori.length, 16);
  const { existsSync } = await import('node:fs');
  for (const k of d.kategori) assert.ok(existsSync(new URL(`../../../design/ikon/${k.ikon}.svg`, import.meta.url)), k.ikon);
});

test('kirim ulang, juga bersamaan, tidak membuat catatan dobel', async () => {
  const x = isi();
  const hasil = await Promise.all(Array.from({ length: 5 }, () => minta(ibu, 'transaksi', x)));
  assert.deepEqual(hasil.map((h) => h.status), [200, 200, 200, 200, 200]);
  assert.equal(await db.transaction.count(), 1);
  assert.equal((await minta(kakak, 'transaksi', x)).status, 400);
  await minta(ibu, `transaksi/${x.id}/hapus`, {});
  assert.equal((await minta(ibu, 'transaksi', x)).status, 200);
  assert.equal((await data()).transaksi.length, 0, 'kiriman terlambat tidak menghidupkan catatan yang diurungkan');
});

test('saldo cocok dengan hitungan terpisah setelah 400 langkah acak', async () => {
  let benih = 7;
  const acak = (n: number) => { benih = (benih * 1103515245 + 12345) % 2147483648; return Math.floor((benih / 2147483648) * n); };
  const D = ['kas', 'bank', 'e-wallet'];
  await minta(admin, 'dompet/bank', { nama: 'Bank', hewan: 'gajah', saldoAwal: 3_700_000 });
  const hidup = new Map<string, { jenis: string; nominal: number; dompetId: string; dompetTujuanId?: string }>();
  for (let i = 0; i < 400; i++) {
    const jenis = ['keluar', 'masuk', 'pindah'][acak(3)];
    const a = acak(3);
    const x = isi({
      jenis, nominal: 1 + acak(9_999_999), dompetId: D[a],
      dompetTujuanId: jenis === 'pindah' ? D[(a + 1 + acak(2)) % 3] : undefined,
      kategoriId: jenis === 'masuk' ? 'masuk-gaji' : 'keluar-makan',
    });
    const [lama] = [...hidup.keys()].slice(acak(hidup.size || 1));
    const aksi = acak(4);
    if (aksi === 0 && lama) { await minta(ibu, `transaksi/${lama}/hapus`, {}); hidup.delete(lama); }
    else if (aksi === 1 && lama) { assert.equal((await minta(ibu, `transaksi/${lama}`, x)).status, 200); hidup.set(lama, x as never); }
    else { assert.equal((await minta(ibu, 'transaksi', x)).status, 200); hidup.set(x.id, x as never); }
  }
  const harap: Record<string, number> = { kas: 0, bank: 3_700_000, 'e-wallet': 0 };
  for (const t of hidup.values()) {
    harap[t.dompetId] += t.jenis === 'masuk' ? t.nominal : -t.nominal;
    if (t.jenis === 'pindah') harap[t.dompetTujuanId!] += t.nominal;
  }
  assert.deepEqual(await saldo(), harap);
  assert.equal((await data()).transaksi.length, hidup.size);
});

test('sesuaikan saldo mencatat selisih, dan mengulang tidak menambah', async () => {
  const banyak = await db.transaction.count();
  for (let i = 0; i < 2; i++) assert.equal((await minta(admin, 'dompet/kas/sesuaikan', { saldo: 123_456 })).status, 200);
  assert.equal((await saldo()).kas, 123_456);
  assert.equal(await db.transaction.count(), banyak + 1);
});

test('isian buruk ditolak', async () => {
  const buruk = [
    { id: 'x' }, { nominal: 0 }, { nominal: -5 }, { nominal: 1.5 }, { nominal: '50000' }, { nominal: 1e11 }, { jenis: 'sesuaikan' },
    { dompetId: 'tidak-ada' }, { kategoriId: 'masuk-gaji' }, { kategoriId: null }, { tanggal: '2026-02-30' }, { tanggal: '2999-01-01' },
    { tanggal: 5 }, { catatan: 'x'.repeat(101) }, { jenis: 'pindah', dompetTujuanId: 'kas' }, { jenis: 'pindah' },
  ];
  for (const b of buruk) assert.equal((await minta(ibu, 'transaksi', isi(b))).status, 400, JSON.stringify(b));
});

test('anggota hanya mengubah catatannya, admin semua', async () => {
  const x = isi();
  await minta(ibu, 'transaksi', x);
  assert.equal((await minta(kakak, `transaksi/${x.id}`, x)).status, 400);
  assert.equal((await minta(kakak, `transaksi/${x.id}/hapus`, {})).status, 400);
  assert.equal((await minta(ibu, `transaksi/${x.id}`, { ...x, nominal: 60_000 })).status, 200);
  assert.equal((await minta(admin, `transaksi/${x.id}/hapus`, {})).status, 200);
  for (const j of ['dompet', 'dompet/kas', 'dompet/kas/arsip', 'dompet/kas/sesuaikan', 'kategori/keluar-makan', 'kategori/keluar-makan/arsip'])
    assert.equal((await minta(ibu, j, {})).status, 403, j);
  assert.equal((await minta(undefined, 'data')).status, 401);
});

test('kategori: anggota boleh menambah, nama kembar ditolak, yang diarsipkan tidak bisa dipakai lagi', async () => {
  const k = (await minta(ibu, 'kategori', { nama: 'Jajan', ikon: 'makan', jenis: 'keluar' })).data.id;
  assert.ok(k);
  assert.equal((await minta(ibu, 'kategori', { nama: 'JAJAN', ikon: 'makan', jenis: 'keluar' })).status, 400);
  const x = isi({ kategoriId: k });
  await minta(ibu, 'transaksi', x);
  assert.equal((await minta(admin, `kategori/${k}/arsip`, { arsip: true })).status, 200);
  assert.equal((await minta(ibu, 'transaksi', isi({ kategoriId: k }))).status, 400);
  assert.equal((await minta(ibu, `transaksi/${x.id}`, { ...x, nominal: 1 })).status, 200, 'catatan lama tetap bisa diubah');
});

test('ikon dompet: merek dan gambar JPEG kecil diterima, selain itu ditolak', async () => {
  const pasang = async (hewan: unknown) => (await minta(admin, 'dompet/kas', { nama: 'Kas', hewan, saldoAwal: 0 })).status;
  const jpeg = `data:image/jpeg;base64,/9j/${'A'.repeat(400)}`;
  for (const x of ['gopay', 'dana', 'shopeepay', 'ovo', 'linkaja', 'bank', 'dbs', 'bca', 'jago', 'mandiri', jpeg]) assert.equal(await pasang(x), 200, String(x).slice(0, 20));
  assert.equal((await data()).dompet.find((d: { id: string }) => d.id === 'kas').hewan, jpeg);
  for (const x of ['naga', undefined, 'data:image/svg+xml;base64,PHN2Zz4=', 'data:image/jpeg;base64,PHN2Zz4=', `${jpeg}" onerror="x`, `${jpeg}\n`, jpeg + 'A'.repeat(40_000)])
    assert.equal(await pasang(x), 400, String(x).slice(0, 40));
  assert.equal(await pasang('ayam'), 200);
});

test('dompet berisi tidak bisa diarsipkan', async () => {
  assert.equal((await minta(admin, 'dompet/kas/arsip', { arsip: true })).status, 400);
  await minta(admin, 'dompet', { nama: 'Tabungan', hewan: 'ayam', saldoAwal: 0 });
  const id = (await data()).dompet[3].id;
  assert.equal((await minta(admin, `dompet/${id}/arsip`, { arsip: true })).status, 200);
  assert.equal((await minta(ibu, 'transaksi', isi({ dompetId: id }))).status, 400);
});

test('laporan bulan lama: hanya pengeluaran dua periode, tanpa yang dihapus, dan hanya untuk yang masuk', async () => {
  const { geserBulan } = await import('../src/periode.ts');
  const [lama, sebelum] = [geserBulan(hariIni.slice(0, 7), -8), geserBulan(hariIni.slice(0, 7), -9)];
  const [x, y, z] = [isi({ tanggal: `${lama}-10`, nominal: 1 }), isi({ tanggal: `${sebelum}-10`, nominal: 2 }), isi({ tanggal: `${lama}-11`, nominal: 3 })];
  for (const i of [x, y, z, isi({ tanggal: `${lama}-10`, jenis: 'masuk', kategoriId: 'masuk-gaji' })]) assert.equal((await minta(ibu, 'transaksi', i)).status, 200);
  await minta(ibu, `transaksi/${z.id}/hapus`, {});
  const { data: h } = await minta(kakak, `laporan/${lama}`);
  assert.deepEqual(h.transaksi.map((t: { id: string }) => t.id), [x.id, y.id]);
  assert.deepEqual([h.periode.nama, h.lalu.nama, h.lalu.mulai], [lama, sebelum, `${sebelum}-01`]);
  assert.equal((await minta(ibu, `laporan/${sebelum}`)).data.lalu, undefined, 'belum ada catatan sebelumnya');
  const d = await data();
  assert.deepEqual([d.bulanPertama, d.periodeLalu.nama], [sebelum, geserBulan(d.periode.nama, -1)]);
  for (const b of ['2026-13', 'x', geserBulan(d.periode.nama, 1)]) assert.equal((await minta(ibu, `laporan/${b}`)).status, 400);
  assert.equal((await minta(undefined, `laporan/${lama}`)).status, 401);
  for (const i of [x, y]) await minta(ibu, `transaksi/${i.id}/hapus`, {});
});

test('anggaran: hanya admin, berlanjut, dan bulan lama tidak berubah', async () => {
  const { geserBulan } = await import('../src/periode.ts');
  const { anggaranSaat } = await import('../src/catatan.ts');
  const { periode, anggaran } = await data();
  const [lalu, depan] = [geserBulan(periode.nama, -1), geserBulan(periode.nama, 5)];
  assert.deepEqual(anggaran, []);
  const id = 'keluar-makan';
  assert.equal((await minta(ibu, `anggaran/${id}`, { batas: 5 })).status, 403);
  for (const batas of [-1, 1.5, '5', null]) assert.equal((await minta(admin, `anggaran/${id}`, { batas })).status, 400);
  for (const k of ['masuk-gaji', 'tidak-ada']) assert.equal((await minta(admin, `anggaran/${k}`, { batas: 5 })).status, 400);
  await db.budget.create({ data: { categoryId: id, fromPeriod: lalu, amount: 500_000n } });
  assert.deepEqual((await data()).anggaran, [{ kategoriId: id, batas: 500_000 }], 'berlanjut dari bulan lalu');
  for (const batas of [600_000, 700_000]) assert.equal((await minta(admin, `anggaran/${id}`, { batas })).status, 200);
  assert.deepEqual((await minta(kakak, 'data')).data.anggaran, [{ kategoriId: id, batas: 700_000 }]);
  assert.deepEqual([await anggaranSaat(lalu), await anggaranSaat(depan)], [[{ kategoriId: id, batas: 500_000 }], [{ kategoriId: id, batas: 700_000 }]]);
  await minta(admin, `kategori/${id}/arsip`, { arsip: true });
  assert.deepEqual((await data()).anggaran, []);
  assert.equal((await minta(admin, `anggaran/${id}`, { batas: 5 })).status, 400);
  await minta(admin, `kategori/${id}/arsip`, { arsip: false });
  assert.equal((await minta(admin, `anggaran/${id}`, { batas: 0 })).status, 200);
  assert.deepEqual([await anggaranSaat(periode.nama), (await anggaranSaat(lalu)).length], [[], 1], 'dihapus mulai bulan ini saja');
});

test('berulang: satu jatuh tempo tercatat sekali, juga saat dikonfirmasi bersamaan', async () => {
  const id = randomUUID();
  const jadwal = { jenis: 'keluar', nominal: 350_000, dompetId: 'bank', kategoriId: 'keluar-internet-pulsa', catatan: 'Internet', setiap: 'bulan', mulai: hariIni };
  assert.equal((await minta(ibu, `berulang/${id}`, jadwal)).status, 403);
  for (const x of [{ jenis: 'pindah', dompetTujuanId: 'kas' }, { nominal: 0 }, { setiap: 'hari' }, { mulai: '2026-02-30' }, { mulai: '2020-01-01' }, { mulai: '2099-01-01' }, { kategoriId: 'masuk-gaji' }])
    assert.equal((await minta(admin, `berulang/${id}`, { ...jadwal, ...x })).status, 400, JSON.stringify(x));
  for (const nominal of [300_000, 350_000]) assert.equal((await minta(admin, `berulang/${id}`, { ...jadwal, nominal })).status, 200);
  assert.deepEqual((await minta(kakak, 'data')).data.berulang, [{ id, ...jadwal, selesai: [] }]);

  const jml = () => db.transaction.count({ where: { recurringId: id, deletedAt: null } });
  const sebelum = (await saldo()).bank;
  const catat = (nominal: number) => isi({ nominal, dompetId: 'bank', kategoriId: jadwal.kategoriId, berulangId: id, jatuhTempo: hariIni });
  const [a, b] = [catat(350_000), catat(360_000)];
  const hasil = await Promise.all([minta(ibu, 'transaksi', a), minta(kakak, 'transaksi', b), minta(ibu, 'transaksi', a), minta(kakak, 'transaksi', b)]);
  assert.deepEqual(hasil.map((h) => h.status), [200, 200, 200, 200]);
  assert.equal(await jml(), 1);
  const [menang] = await db.transaction.findMany({ where: { recurringId: id } });
  const [punyaku, kalah, siapa] = menang.id === a.id ? [ibu, b, 'ibu'] : [kakak, a, 'kakak'];
  assert.equal((await minta(punyaku === ibu ? kakak : ibu, 'transaksi', kalah)).data.sudahDicatat, siapa);
  assert.equal((await saldo()).bank, sebelum - Number(menang.amount));
  assert.deepEqual((await data()).berulang[0].selesai, [hariIni]);
  assert.equal((await minta(kakak, `berulang/${id}/lewati`, { jatuhTempo: hariIni })).status, 400, 'yang sudah dicatat tidak bisa dilewati');
  await assert.rejects(db.transaction.create({ data: { ...menang, id: randomUUID() } }), 'indeks unik di database');

  // Diurungkan: menunggu lagi, bisa dicatat lagi, dan yang lama tidak bisa dipulihkan menjadi dobel.
  await minta(punyaku, `transaksi/${menang.id}/hapus`, {});
  assert.deepEqual((await data()).berulang[0].selesai, []);
  const ulang = catat(355_000);
  assert.equal((await minta(kakak, 'transaksi', ulang)).data.sudahDicatat, undefined);
  assert.equal((await minta(admin, `transaksi/${menang.id}/pulihkan`, {})).status, 400);
  assert.equal(await jml(), 1);
  await minta(kakak, `transaksi/${ulang.id}/hapus`, {});
  assert.equal((await minta(admin, `transaksi/${menang.id}/pulihkan`, {})).status, 200);
  await minta(admin, `transaksi/${menang.id}/hapus`, {});

  for (let i = 0; i < 2; i++) assert.equal((await minta(kakak, `berulang/${id}/lewati`, { jatuhTempo: hariIni })).status, 200);
  assert.deepEqual((await data()).berulang[0].selesai, [hariIni]);
  assert.equal((await saldo()).bank, sebelum, 'melewati tidak mengubah saldo');
  assert.equal((await minta(ibu, 'transaksi', { ...catat(1), berulangId: randomUUID() })).status, 400);
  assert.equal((await minta(ibu, `berulang/${id}/hapus`, {})).status, 403);
  assert.equal((await minta(admin, `berulang/${id}/hapus`, {})).status, 200);
  assert.deepEqual((await data()).berulang, []);
  const telat = catat(5);
  assert.equal((await minta(ibu, 'transaksi', telat)).status, 200, 'konfirmasi offline tetap diterima walau jadwalnya sudah dihapus');
  assert.equal(await jml(), 1);
  await minta(ibu, `transaksi/${telat.id}/hapus`, {});
});

test('awal bulan: hanya admin, 1 sampai 28, berlaku mulai periode berikutnya', async () => {
  const { periode, awalBulan } = await data();
  assert.deepEqual(awalBulan, { sekarang: 1, berikutnya: 1 });
  assert.equal(periode.nama, hariIni.slice(0, 7));
  const { geserBulan } = await import('../src/periode.ts');
  const sejak = geserBulan(periode.nama, 1);
  assert.equal((await minta(ibu, 'awal-bulan', { tanggal: 25, sejak })).status, 403);
  for (const tanggal of [0, 29, 1.5, '25', null]) assert.equal((await minta(admin, 'awal-bulan', { tanggal, sejak })).status, 400);
  assert.equal((await minta(admin, 'awal-bulan', { tanggal: 25, sejak: periode.nama })).status, 400);
  for (const tanggal of [10, 25]) assert.equal((await minta(admin, 'awal-bulan', { tanggal, sejak })).status, 200);
  const baru = await data();
  assert.deepEqual(baru.periode, periode, 'bulan berjalan tidak berubah');
  assert.deepEqual(baru.awalBulan, { sekarang: 1, berikutnya: 25 });
  assert.equal(await db.periodRule.count(), 1);
});

test('awal bulan 25 sudah berjalan: periode dan saldo ikut benar', async () => {
  const lama = await data();
  await db.periodRule.create({ data: { fromPeriod: '2020-01', startDay: 25 } });
  const { periodeSaat } = await import('../src/periode.ts');
  const kini = await data();
  assert.deepEqual(kini.periode, periodeSaat([{ fromPeriod: '2020-01', startDay: 25 }], hariIni));
  assert.equal(kini.awalBulan.sekarang, 25);
  assert.deepEqual(kini.dompet, lama.dompet, 'saldo tidak bergantung periode');
});

test('pulihkan: hanya admin, sampai 30 hari, saldo kembali tepat', async () => {
  const terhapus = async () => (await minta(admin, 'terhapus')).data.transaksi as { id: string; oleh: string; dihapus: string; sampai: string }[];
  const awal = await saldo();
  const [a, b] = [isi({ nominal: 70_000 }), isi({ jenis: 'pindah', nominal: 30_000, dompetTujuanId: 'bank', kategoriId: null })];
  for (const x of [a, b]) assert.equal((await minta(ibu, 'transaksi', x)).status, 200);
  const penuh = await saldo();
  for (const x of [a, b]) await minta(ibu, `transaksi/${x.id}/hapus`, {});
  assert.deepEqual(await saldo(), awal);
  // Dua penghapusan bisa jatuh di milidetik yang sama, jadi jaraknya dibuat pasti.
  await db.transaction.update({ where: { id: a.id }, data: { deletedAt: new Date(Date.now() - 1000) } });
  const [atas] = await terhapus();
  assert.equal(atas.id, b.id, 'yang terakhir dihapus paling atas');
  assert.equal(atas.dihapus, hariIni);
  assert.equal(Date.parse(atas.sampai) - Date.parse(atas.dihapus), 30 * 86400_000);

  assert.equal((await minta(ibu, 'terhapus')).status, 403);
  assert.equal((await minta(ibu, `transaksi/${a.id}/pulihkan`, {})).status, 403);
  assert.deepEqual(await saldo(), awal);
  assert.equal((await minta(admin, 'transaksi/tidak-ada/pulihkan', {})).status, 400);

  for (const x of [a, b, a]) assert.equal((await minta(admin, `transaksi/${x.id}/pulihkan`, {})).status, 200, 'kiriman ulang juga diterima');
  assert.deepEqual(await saldo(), penuh);
  assert.ok(!(await terhapus()).some((t) => t.id === a.id || t.id === b.id));
  assert.equal((await data()).transaksi.find((t: { id: string }) => t.id === a.id).oleh, 'ibu', 'pencatatnya tetap');

  const mundur = (ms: number) => db.transaction.update({ where: { id: a.id }, data: { deletedAt: new Date(Date.now() - ms) } });
  await mundur(30 * 86400_000 + 1000);
  assert.ok(!(await terhapus()).some((t) => t.id === a.id));
  assert.equal((await minta(admin, `transaksi/${a.id}/pulihkan`, {})).status, 400);
  await mundur(30 * 86400_000 - 60_000);
  assert.ok((await terhapus()).some((t) => t.id === a.id));
  assert.equal((await minta(admin, `transaksi/${a.id}/pulihkan`, {})).status, 200);

  await minta(admin, `transaksi/${b.id}/hapus`, {});
  await db.wallet.update({ where: { id: 'bank' }, data: { archived: true } });
  const ditolak = await minta(admin, `transaksi/${b.id}/pulihkan`, {});
  assert.equal(ditolak.status, 400);
  assert.match(ditolak.data.pesan, /Bank sedang diarsipkan/);
  await db.wallet.update({ where: { id: 'bank' }, data: { archived: false } });
  assert.equal((await minta(admin, `transaksi/${b.id}/pulihkan`, {})).status, 200);
  assert.deepEqual(await saldo(), penuh);
});
