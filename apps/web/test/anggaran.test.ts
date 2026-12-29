import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hitungAnggaran, peringatanBaru, tandaAnggaran, teksSisa } from '../src/anggaran.ts';
import type { Data } from '../src/catatan.ts';

const t = (kategoriId: string, nominal: number, tanggal = '2026-12-10', jenis = 'keluar') => ({ kategoriId, nominal, tanggal, jenis });
const data = (anggaran: [string, number][], transaksi: object[]) => ({
  periode: { nama: '2026-12', mulai: '2026-12-01', selesai: '2026-12-31' }, transaksi,
  kategori: ['a', 'b', 'c', 'd'].map((id) => ({ id, nama: id.toUpperCase(), ikon: 'makan', jenis: 'keluar', arsip: false })), anggaran: anggaran.map(([kategoriId, batas]) => ({ kategoriId, batas })),
}) as unknown as Data;

test('hanya pengeluaran bulan berjalan; yang mendesak di atas; sisa total ikut dikurangi yang lewat', () => {
  const h = hitungAnggaran(data([['a', 1000], ['b', 1000], ['c', 100], ['d', 500]], [
    t('a', 100), t('a', 999, '2026-11-30'), t('a', 999, '2027-01-01'), t('b', 300), t('b', 50, '2026-12-31'), t('c', 150), t('d', 400), t('a', 9999, undefined, 'pindah'), t('x', 5),
  ]));
  assert.deepEqual(h.baris.map((b) => [b.kategori.id, b.terpakai, b.status, b.persen, teksSisa(b)]), [
    ['c', 150, 'lewat', 100, 'Lewat Rp50'], ['d', 400, 'hampir', 80, 'Sisa Rp100'], ['b', 350, 'aman', 35, 'Sisa Rp650'], ['a', 100, 'aman', 10, 'Sisa Rp900'],
  ]);
  assert.deepEqual([h.batas, h.sisa], [2600, 1600]);
});

test('ambang tepat di 80% dan 100%, dan pas 100% belum dianggap lewat', () => {
  const tanda = (n: number) => tandaAnggaran(hitungAnggaran(data([['a', 1000]], [t('a', n)])).baris);
  assert.deepEqual([tanda(799), tanda(800), tanda(999), tanda(1000)], [[], ['a/80'], ['a/80'], ['a/80', 'a/100']]);
  const { baris } = hitungAnggaran(data([['a', 1000]], [t('a', 1000)]));
  assert.deepEqual([baris[0].status, peringatanBaru(baris, ['a/100'])[0].judul], ['hampir', 'Anggaran A sudah habis']);
});

test('melompat ke atas 100% memberi satu peringatan, yang sudah pernah tidak diulang', () => {
  const { baris } = hitungAnggaran(data([['a', 1000]], [t('a', 1500)]));
  assert.deepEqual(peringatanBaru(baris, tandaAnggaran(baris)).map((p) => [p.judul, p.isi]), [['Anggaran A sudah lewat', 'Lewat Rp500 dari Rp1.000.']]);
  assert.deepEqual(peringatanBaru(baris, []), []);
});

test('data lama tanpa anggaran tidak bermasalah', () => assert.deepEqual(hitungAnggaran({ ...data([], []), anggaran: undefined }), { baris: [], batas: 0, sisa: 0 }));
