import assert from 'node:assert/strict';
import { test } from 'node:test';
import { geserBulan, periodeSaat, type Aturan } from '../src/periode.ts';

const p = (aturan: Aturan[], hari: string) => { const x = periodeSaat(aturan, hari); return `${x.nama} ${x.mulai} ${x.selesai}`; };
const r = (fromPeriod: string, startDay: number) => ({ fromPeriod, startDay });

test('tanpa aturan sama dengan kalender', () => {
  assert.equal(p([], '2026-12-29'), '2026-12 2026-12-01 2026-12-31');
  assert.equal(p([], '2028-02-29'), '2028-02 2028-02-01 2028-02-29');
});

test('contoh PRD: tanggal 25, Januari berjalan 25 Des sampai 24 Jan', () => {
  const a = [r('2020-01', 25)];
  assert.equal(p(a, '2026-12-25'), '2027-01 2026-12-25 2027-01-24');
  assert.equal(p(a, '2026-12-24'), '2026-12 2026-11-25 2026-12-24');
});

test('peralihan: periode lama tetap, lalu satu periode lebih pendek atau lebih panjang', () => {
  const a = [r('2027-01', 25)];
  assert.equal(p(a, '2026-12-31'), '2026-12 2026-12-01 2026-12-31');
  assert.equal(p(a, '2027-01-01'), '2027-01 2027-01-01 2027-01-24');
  assert.equal(p(a, '2027-01-25'), '2027-02 2027-01-25 2027-02-24');
  const b = [...a, r('2027-03', 1)];
  assert.equal(p(b, '2027-03-31'), '2027-03 2027-02-25 2027-03-31');
});

test('semua pergantian: tiap hari masuk tepat satu periode dan nama bulan tidak berulang', () => {
  for (let dari = 1; dari <= 28; dari++) for (let ke = 1; ke <= 28; ke++) {
    const a = [r('2020-01', dari), r('2027-03', ke)];
    let lalu = periodeSaat(a, '2026-12-31');
    for (let t = Date.parse('2027-01-01'); t < Date.parse('2027-06-01'); t += 86400_000) {
      const hari = new Date(t).toISOString().slice(0, 10);
      const x = periodeSaat(a, hari);
      assert.ok(x.mulai <= hari && hari <= x.selesai);
      if (x.nama === lalu.nama) assert.deepEqual(x, lalu);
      else {
        assert.equal(x.nama, geserBulan(lalu.nama, 1));
        assert.equal(x.mulai, hari);
        assert.equal(Date.parse(x.mulai) - Date.parse(lalu.selesai), 86400_000);
      }
      lalu = x;
    }
  }
});
