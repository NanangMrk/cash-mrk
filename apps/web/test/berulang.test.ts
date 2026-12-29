import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Panggil } from '../src/api.ts';
import { denganIsi, gabung, kirimAntrean, type Antre } from '../src/antrean.ts';
import { berikutnya, jatuhTempo, menunggu, pengingat, teksJatuh, teksSetiap, type Jadwal } from '../src/berulang.ts';
import type { Data } from '../src/catatan.ts';

const j = (mulai: string, setiap: Jadwal['setiap'], selesai: string[] = [], id = 'a'): Jadwal => ({ id, jenis: 'keluar', nominal: 350_000, dompetId: 'kas', kategoriId: 'net', catatan: 'Internet', setiap, mulai, selesai });
const data = (...berulang: Jadwal[]) => ({
  user: { name: 'Ibu' }, periode: { nama: '2026-12', mulai: '2026-12-01', selesai: '2026-12-31' }, awalBulan: { sekarang: 1, berikutnya: 1 },
  dompet: [{ id: 'kas', nama: 'Kas', saldo: 0 }], kategori: [{ id: 'net', nama: 'Internet & pulsa', ikon: 'internet-pulsa' }], transaksi: [], berulang,
}) as unknown as Data;
const hari = (d: Data, kini: string) => menunggu(d, kini).map((x) => x.tanggal);

test('tanggal 29-31 jatuh di hari terakhir bulan pendek, lalu kembali lagi', () => {
  assert.deepEqual(jatuhTempo(j('2027-12-31', 'bulan'), '2028-05-01'), ['2027-12-31', '2028-01-31', '2028-02-29', '2028-03-31', '2028-04-30']);
  assert.deepEqual(jatuhTempo(j('2028-02-29', 'tahun'), '2032-12-31'), ['2028-02-29', '2029-02-28', '2030-02-28', '2031-02-28', '2032-02-29']);
  assert.deepEqual(jatuhTempo(j('2026-12-25', 'minggu'), '2027-01-08'), ['2026-12-25', '2027-01-01', '2027-01-08']);
  assert.deepEqual(jatuhTempo(j('2027-01-05', 'bulan'), '2027-01-04'), []);
});

test('menunggu: yang lewat, hari ini, dan besok; yang sudah dicatat atau dilewati tidak muncul lagi', () => {
  const d = data(j('2026-11-30', 'bulan', ['2026-11-30']), j('2026-12-31', 'bulan', [], 'b'));
  assert.deepEqual([hari(d, '2026-12-28'), hari(d, '2026-12-29'), hari(d, '2027-01-01')], [[], ['2026-12-30'], ['2026-12-30', '2026-12-31']]);
  assert.equal(berikutnya(d.berulang![0], d, '2026-12-01'), '2026-12-30');
  assert.equal(berikutnya(j('2026-12-01', 'tahun', ['2026-12-01', '2027-12-01']), d, '2026-12-29'), '2028-12-01');
  assert.deepEqual([teksJatuh('2026-12-30', '2026-12-29'), teksJatuh('2026-12-29', '2026-12-29'), teksJatuh('2026-12-28', '2026-12-29'), teksJatuh('2026-12-05', '2026-12-29')], ['besok', 'hari ini', 'kemarin', '5 Des']);
  assert.deepEqual([teksSetiap(j('2026-12-31', 'minggu')), teksSetiap(j('2026-12-31', 'bulan')), teksSetiap(j('2026-12-31', 'tahun'))], ['Setiap Kamis', 'Setiap tanggal 31', 'Setiap 31 Des']);
});

test('konfirmasi di antrean langsung menghilangkan yang menunggu, tetap begitu setelah diubah, dan kembali kalau dibatalkan', () => {
  const d = data(j('2026-12-29', 'bulan'));
  const a: Antre = { id: 'x', pemilik: 'p', dibuat: '', versi: 1, isi: { jenis: 'keluar', nominal: 1, dompetId: 'kas', kategoriId: 'net', tanggal: '2026-12-29', catatan: '', berulangId: 'a', jatuhTempo: '2026-12-29' } };
  const sesudah = gabung(d, [a], '2026-12-29');
  assert.deepEqual([hari(sesudah, '2026-12-29'), hari(gabung(d, [], '2026-12-29'), '2026-12-29')], [[], ['2026-12-29']]);
  assert.deepEqual([pengingat(sesudah, '2026-12-29').map((x) => x.tanggal), pengingat(d, '2026-12-29').map((x) => x.tanggal)], [['2027-01-29'], ['2026-12-29', '2027-01-29']]);
  assert.deepEqual(hari(gabung(d, [denganIsi(a, { jenis: 'keluar', nominal: 2, dompetId: 'kas', kategoriId: 'net', tanggal: '2026-12-29', catatan: '' })], '2026-12-29'), '2026-12-29'), []);
});

test('kalah cepat dari anggota lain: dianggap beres, tidak dikirim lagi, dan namanya diberitahukan', async () => {
  const hp = new Map<string, Antre>([['x', { id: 'x', pemilik: 'p', dibuat: '', versi: 2, dicoba: true, diubah: true, isi: { berulangId: 'a' } as Antre['isi'] }]]);
  const jalur: string[] = [];
  const hasil = await kirimAntrean([...hp.values()], async (id, f) => { const lama = hp.get(id), baru = f(lama); if (baru) hp.set(id, baru); return lama; },
    (async (p: string) => { jalur.push(p); return { sudahDicatat: 'Ayah' }; }) as Panggil);
  assert.deepEqual([hasil, jalur, hp.get('x')!.terkirim, hp.get('x')!.ditolak], [['Ayah'], ['transaksi'], true, undefined]);
});
