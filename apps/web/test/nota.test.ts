import assert from 'node:assert/strict';
import { test } from 'node:test';
import { kembarannya, ketajaman, ringkasNota, selisihNota, tanggalFoto, type HasilNota, type Nota } from '../src/nota.ts';
import type { Data } from '../src/catatan.ts';

const hasil: HasilNota = { toko: 'Toko A', tanggal: null, total: 95, diskon: 10, biaya: 5, item: [{ nama: 'x', jumlah: 1, harga: 60, subtotal: 60 }, { nama: 'y', jumlah: 1, harga: 40, subtotal: 40 }] };
const nota = (id: string, x: Partial<Nota> = {}): Nota => ({ id, dibuat: '2026-12-29T09:00:00Z', foto: '', siap: true, ...x });

test('selisih menghitung diskon dan biaya, dan diam bila tidak ada item', () => {
  assert.equal(selisihNota(hasil, 95), 0);
  assert.equal(Math.abs(selisihNota(hasil, 100)!), 5);
  assert.equal(selisihNota({ ...hasil, item: [] }, 95), undefined);
  assert.equal(selisihNota(undefined, 95), undefined);
});

test('nota dobel: toko, tanggal, dan total sama', () => {
  const data = { transaksi: [{ id: '1', jenis: 'keluar', nominal: 95, tanggal: '2026-12-29', catatan: 'Toko A', oleh: 'Ibu' }] } as unknown as Data;
  assert.equal(kembarannya(data, { toko: 'toko a ', tanggal: '2026-12-29', total: 95 })?.oleh, 'Ibu');
  assert.ok(!kembarannya(data, { toko: 'Toko A', tanggal: '2026-12-28', total: 95 }));
  assert.ok(!kembarannya(data, { toko: 'Toko A', tanggal: '2026-12-29', total: 96 }));
});

test('ringkasan nota di Beranda, dan tanggal foto', () => {
  assert.ok(!ringkasNota([]));
  assert.match(ringkasNota([nota('a'), nota('b')])!.judul, /^2 nota perlu diperiksa/);
  assert.match(tanggalFoto(nota('a')), /^2026-12-\d\d$/);
});

test('gambar yang tajam mendapat nilai lebih tinggi daripada yang buram', () => {
  const gambar = (terang: (x: number) => number) => ({ width: 8, data: Array.from({ length: 8 * 8 * 4 }, (_, i) => terang((i >> 2) % 8)) });
  assert.ok(ketajaman(gambar((x) => (x % 4 < 2 ? 0 : 255))) > ketajaman(gambar((x) => [64, 64, 128, 192][x % 4])));
  assert.equal(ketajaman(gambar(() => 100)), 0);
});
