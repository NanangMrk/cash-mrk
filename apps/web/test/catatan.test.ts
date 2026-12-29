import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bacaKetikan, bertanda, namaTanggal, perHari, periodeLanjut, posisiKursor, rupiah, salam, tanggalLengkap, terakhirku, totalPeriode, uraikan, type Data, type Transaksi } from '../src/catatan.ts';
import { uuid } from '../src/uuid.ts';

const t = (x: Partial<Transaksi>): Transaksi => ({
  id: 'x', jenis: 'keluar', nominal: 1000, dompetId: 'kas', dompetTujuanId: null, kategoriId: 'makan', tanggal: '2026-12-29',
  catatan: '', oleh: 'Ibu', milikku: true, dibuat: '2026-12-29T01:00:00Z', ...x,
});
const data: Data = {
  user: { name: 'Ibu', username: 'ibu', role: 'anggota' }, periode: { nama: '2026-12', mulai: '2026-12-01', selesai: '2026-12-31' }, awalBulan: { sekarang: 1, berikutnya: 1 },
  dompet: [{ id: 'kas', nama: 'Kas', hewan: 'ayam', saldoAwal: 0, saldo: 0, arsip: false }, { id: 'bank', nama: 'Bank', hewan: 'gajah', saldoAwal: 0, saldo: 0, arsip: false }],
  kategori: [{ id: 'makan', nama: 'Makan', ikon: 'makan', jenis: 'keluar', arsip: false }],
  transaksi: [
    t({ nominal: 185_000, catatan: 'Toko Sumber' }), t({ jenis: 'pindah', nominal: 700_000, dompetTujuanId: 'bank', kategoriId: null }),
    t({ jenis: 'sesuaikan', nominal: -5_000, kategoriId: null }),
    t({ jenis: 'masuk', nominal: 7_500_000, tanggal: '2026-12-01', kategoriId: null, dibuat: '2026-12-29T09:00:00Z' }),
    t({ nominal: 9_000, tanggal: '2026-11-30' }),
  ],
};

test('rupiah dan tanggal', () => {
  assert.equal(rupiah(4_850_000), 'Rp4.850.000');
  assert.equal(rupiah(-500), '−Rp500');
  assert.equal(bertanda(7_335_000), '+Rp7.335.000');
  assert.equal(bertanda(0), 'Rp0');
  assert.equal(namaTanggal('2026-12-29', '2026-12-29'), 'Hari ini');
  assert.equal(namaTanggal('2026-12-31', '2027-01-01'), 'Kemarin');
  assert.equal(namaTanggal('2026-12-27', '2026-12-29'), 'Min, 27 Des');
  assert.equal(tanggalLengkap('2026-12-29', '2026-12-29'), 'Hari ini, 29 Des');
  assert.deepEqual([3, 4, 11, 15, 18].map(salam), ['Malam', 'Pagi', 'Siang', 'Sore', 'Malam']);
});

test('pindah, penyesuaian, dan bulan lain tidak masuk total bulan ini', () => {
  assert.deepEqual(totalPeriode(data), { masuk: 7_500_000, keluar: 185_000 });
  assert.equal(perHari(data, 'semua', '')[0].jumlah, -185_000);
});

test('saringan dan pencarian', () => {
  assert.equal(perHari(data, 'masuk', '').length, 1);
  assert.equal(perHari(data, 'semua', 'sumber')[0].isi.length, 1);
  assert.equal(perHari(data, 'semua', 'Rp185.000')[0].isi.length, 1);
  assert.equal(perHari(data, 'semua', 'tidak ada').length, 0);
  assert.equal(uraikan(data.transaksi[1], data).dompet, 'Kas ke Bank');
  assert.equal(uraikan(data.transaksi[2], data).nominal, '−Rp5.000');
  assert.equal(terakhirku(data, 'keluar')?.nominal, 185_000);
});

test('nominal yang diketik: titik, sen, dan letak kursor', () => {
  assert.deepEqual(['Rp50.000', '50.000,00', '007', 'abc', '0', 'Rp1.2345'].map(bacaKetikan), ['50000', '50000', '7', '', '0', '12345']);
  assert.equal(posisiKursor('Rp50.000', 0), 8);
  assert.equal(posisiKursor('Rp1.234', 3), 3, 'di kiri titik, supaya Backspace berikutnya menghapus angka');
  assert.equal(posisiKursor('Rp1.234', 4), 2);
  assert.equal(posisiKursor('Rp1.234', 9), 2);
  assert.equal(posisiKursor('', 0), 0);
});

test('uuid diterima server dan tidak berulang', () => {
  const semua = new Set(Array.from({ length: 1000 }, uuid));
  assert.equal(semua.size, 1000);
  for (const u of semua) assert.match(u, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
});

test('contoh periode di layar sama dengan hitungan server', async () => {
  const server = '../../api/src/periode.ts'; // lewat variabel: folder api tidak ikut saat image web dibangun
  const { periodeSaat } = await import(server);
  for (let dari = 1; dari <= 28; dari++) for (let ke = 1; ke <= 28; ke++) {
    const aturan = [{ fromPeriod: '2020-01', startDay: dari }, { fromPeriod: '2028-02', startDay: ke }];
    let p = periodeSaat([aturan[0]], '2028-01-01');
    if (p.nama !== '2028-01') continue;
    for (let i = 0; i < 3; i++) {
      const lanjut = periodeLanjut(p, ke);
      assert.deepEqual(lanjut, periodeSaat(aturan, lanjut.mulai));
      p = lanjut;
    }
  }
});
