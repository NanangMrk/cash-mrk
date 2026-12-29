import assert from 'node:assert/strict';
import { test } from 'node:test';
import { uraikanNota, type Tulisan } from '../src/urai.ts';

/** Tiap baris berisi potongan kiri, tengah, kanan; `miring` dalam derajat. */
function nota(baris: string[][], miring = 0): Tulisan[] {
  const [c, s] = [Math.cos(miring * Math.PI / 180), Math.sin(miring * Math.PI / 180)];
  return baris.flatMap((b, i) => b.map((teks, k) => {
    const [x, y, l] = [k * 220, i * 30, teks.length * 10];
    return { teks, skor: 0.95, kotak: [[x, y], [x + l, y], [x + l, y + 20], [x, y + 20]].map(([p, q]) => [p * c - q * s, p * s + q * c] as [number, number]) };
  })).reverse(); // urutannya tidak boleh berpengaruh
}
const KEPALA = [['TOKO CONTOH'], ['JL. MERDEKA NO. 12'], ['Telp 021-8856174'], ['28/12/2026 17:45', 'No 9308']];

test('nota swalayan miring: jumlah x harga di baris bawah, diskon, dan PPN yang sudah termasuk', () => {
  for (const miring of [0, 5, -5]) {
    assert.deepEqual(uraikanNota(nota([...KEPALA, ['BERAS 5KG'], ['2 x 74.500', '149.000'], ['K0PI 165G'], ['1 x 14.900', '14.900'], ['HARGA JUAL', '163.900'],
      ['DISKON', '-3.900'], ['TOTAL', 'Rp 160.000'], ['TUNAI', '200.000'], ['KEMBALI', '40.000'], ['PPN (termasuk)', '15.855']], miring)), {
      toko: 'TOKO CONTOH', tanggal: '2026-12-28', total: 160_000, diskon: 3_900, biaya: 0,
      item: [{ nama: 'BERAS 5KG', jumlah: 2, harga: 74_500, subtotal: 149_000 }, { nama: 'KOPI 165G', jumlah: 1, harga: 14_900, subtotal: 14_900 }],
    });
  }
});

test('rumah makan: pajak ditambahkan, koma ribuan, tanggal dengan nama bulan', () => {
  const h = uraikanNota(nota([['RM CONTOH'], ['7 Okt 2026'], ['2 Es Teh', '12,000'], ['Soto', '32,000'], ['Sub Total', '44,000'], ['PB1 10%', '4,400'], ['Grand Total', '48,400'], ['QRIS', '48,400']]));
  assert.deepEqual([h.tanggal, h.total, h.biaya, h.item.map((i) => [i.nama, i.jumlah, i.subtotal])], ['2026-10-07', 48_400, 4_400, [['Es Teh', 2, 12_000], ['Soto', null, 32_000]]]);
});

test('nominal tanpa titik terbaca; nomor telepon dan nomor nota tidak dianggap harga', () => {
  const h = uraikanNota(nota([...KEPALA, ['GULA 1KG', '17500'], ['TOTAL', '17500'], ['TUNAI', '20000']]));
  assert.deepEqual([h.total, h.item], [17_500, [{ nama: 'GULA 1KG', jumlah: null, harga: null, subtotal: 17_500 }]]);
});

test('tanpa baris total, angka bayar dipakai hanya bila sama dengan jumlah barangnya', () => {
  const isi = (bayar: string) => uraikanNota(nota([['TOKO CONTOH'], ['01 KASIR', '000123'], ['TEH', '1'], ['2x 13500', '*27000'], ['ROTI'], ['1x 8000', '*8000'], ['BAYAR', bayar]]));
  assert.deepEqual([isi('*35000').total, isi('*35000').item.length], [35_000, 2]);
  assert.equal(isi('*50000').total, null);
});

test('tulisan lain di samping nota tidak dianggap nama toko', () => {
  const luar: Tulisan = { teks: 'KARDUS SEBELAH', skor: 0.95, kotak: [[-300, -40], [-60, -40], [-60, -20], [-300, -20]] };
  const h = uraikanNota([luar, ...nota([...KEPALA, ['GULA 1KG'], ['1 x 17.500', '17.500'], ['TOTAL', '17.500']])]);
  assert.deepEqual([h.toko, h.total], ['TOKO CONTOH', 17_500]);
});

test('yang tidak terbaca dibiarkan kosong, bukan diisi dari angka lain', () => {
  const h = uraikanNota(nota([['TOKO CONTOH'], ['GULA 1KG', '17.500'], ['TEH', '7.200'], ['TUNAI', '50.000'], ['KEMBALI', '25.300']]));
  assert.deepEqual([h.total, h.tanggal], [null, null]);
  const ragu = nota([['TOKO CONTOH'], ['GULA 1KG', '17.500'], ['TOTAL', '17.500']]);
  for (const t of ragu) t.skor = 0.5;
  assert.equal(uraikanNota(ragu).total, null, 'total yang meragukan');
  assert.deepEqual(uraikanNota([]), { toko: null, tanggal: null, total: null, diskon: 0, biaya: 0, item: [] });
});
