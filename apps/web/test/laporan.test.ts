import assert from 'node:assert/strict';
import { test } from 'node:test';
import { gabung } from '../src/antrean.ts';
import type { Data, Transaksi } from '../src/catatan.ts';
import { bahanBulanIni, daftarBulan, hitungLaporan, namaBulan, rentang } from '../src/laporan.ts';

const t = (tanggal: string, nominal: number, x: Partial<Transaksi> = {}): Transaksi => ({
  id: tanggal + nominal, jenis: 'keluar', nominal, dompetId: 'kas', dompetTujuanId: null, kategoriId: 'makan', tanggal, catatan: '', oleh: 'Ibu', milikku: true, dibuat: '', ...x,
});
const des = { nama: '2026-12', mulai: '2026-12-01', selesai: '2026-12-31' };
const nov = { nama: '2026-11', mulai: '2026-11-01', selesai: '2026-11-30' };
const transaksi = [
  t('2026-12-29', 100), t('2026-12-01', 300, { kategoriId: 'dapur', dompetId: 'bank', oleh: 'Ayah' }), t('2026-12-05', 9_999, { jenis: 'masuk' }), t('2026-12-05', 9_999, { jenis: 'pindah' }),
  t('2026-11-29', 500), t('2026-11-30', 7_000), t('2026-10-31', 9_999),
];

test('dibandingkan sampai hari yang sama, hanya pengeluaran', () => {
  const h = hitungLaporan({ periode: des, lalu: nov, transaksi }, {}, '2026-12-29');
  assert.deepEqual([h.total, h.banding], [400, { mulai: '2026-11-01', selesai: '2026-11-29', selisih: -100 }]);
  assert.deepEqual(h.kategori, [{ id: 'dapur', jumlah: 300 }, { id: 'makan', jumlah: 100 }]);
});

test('tanggal 31 dan bulan yang sudah selesai dibandingkan dengan seluruh bulan sebelumnya', () => {
  for (const kini of ['2026-12-31', '2027-02-10']) assert.deepEqual(hitungLaporan({ periode: des, lalu: nov, transaksi }, {}, kini).banding, { mulai: '2026-11-01', selesai: '2026-11-30', selisih: 400 - 7_500 });
});

test('saringan dompet dan anggota berlaku untuk kedua bulan', () => {
  const h = hitungLaporan({ periode: des, lalu: nov, transaksi }, { dompetId: 'bank', oleh: 'Ayah' }, '2026-12-29');
  assert.deepEqual([h.total, h.banding!.selisih, h.kategori.length], [300, 300, 1]);
});

test('bulan pertama tidak dibandingkan; berganti bulan saat offline tetap punya pembanding', () => {
  const data = { user: { name: 'Ibu' }, periode: des, periodeLalu: nov, bulanPertama: '2026-12', awalBulan: { sekarang: 1, berikutnya: 1 }, dompet: [], kategori: [], transaksi } as unknown as Data;
  assert.equal(hitungLaporan(bahanBulanIni(data), {}, '2026-12-29').banding, undefined);
  const jan = gabung(data, [], '2027-01-02');
  assert.deepEqual([jan.periode.nama, bahanBulanIni(jan).lalu], ['2027-01', des]);
  assert.equal(hitungLaporan(bahanBulanIni(jan), {}, '2027-01-02').banding!.selesai, '2026-12-02');
});

test('nama bulan, rentang, dan daftar bulan', () => {
  assert.deepEqual([namaBulan('2026-12', '2026-12-29'), namaBulan('2025-01', '2026-12-29')], ['Desember', 'Januari 2025']);
  assert.deepEqual([rentang('2026-11-01', '2026-11-29'), rentang('2026-10-25', '2026-11-23'), rentang('2026-11-01', '2026-11-01')], ['1–29 Nov', '25 Okt–23 Nov', '1 Nov']);
  assert.deepEqual(daftarBulan({ periode: { ...des, nama: '2027-01' }, bulanPertama: '2026-11' }), ['2027-01', '2026-12', '2026-11']);
  assert.deepEqual(daftarBulan({ periode: des }), ['2026-12']);
});
