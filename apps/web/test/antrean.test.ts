import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Ditolak, SesiBerakhir, TidakTerjangkau, type Panggil } from '../src/api.ts';
import { denganIsi, dihapus, gabung, kirimAntrean, teksSinkron, type Antre, type IsiCatatan } from '../src/antrean.ts';
import type { Data, Transaksi } from '../src/catatan.ts';

const isi = (nominal: number, x: Partial<IsiCatatan> = {}): IsiCatatan => ({ jenis: 'keluar', nominal, dompetId: 'kas', kategoriId: 'makan', tanggal: '2026-12-29', catatan: '', ...x });
const antre = (id: string, x: Partial<Antre> = {}): Antre => ({ id, pemilik: 'p', dibuat: `2026-12-29T01:00:${id.padStart(2, '0')}Z`, isi: isi(1000), versi: 1, ...x });

/** Perangkat dan server tiruan dengan aturan yang sama seperti API asli. */
function dunia() {
  const hp = new Map<string, Antre>();
  const server = new Map<string, IsiCatatan & { hapus?: boolean }>();
  const ubah = async (id: string, f: (x?: Antre) => Antre | undefined) => {
    const lama = hp.get(id), baru = f(lama);
    if (baru) hp.set(id, baru); else hp.delete(id);
    return lama;
  };
  const terima = (jalur: string, x: Record<string, unknown>) => {
    const [, id = x.id as string, aksi] = jalur.split('/');
    const ada = server.get(id);
    if (jalur === 'transaksi') {
      if (ada) return { sudahAda: true };
      const { id: _, ...sisa } = x;
      server.set(id, sisa as IsiCatatan);
      return {};
    }
    if (!ada || ada.hapus) throw new Ditolak('Catatan ini sudah dihapus.', 400);
    server.set(id, aksi ? { ...ada, hapus: true } : x as IsiCatatan);
    return {};
  };
  const kirim = (panggil: (j: string, x: Record<string, unknown>) => unknown) =>
    kirimAntrean([...hp.values()], ubah, (async (j: string, x: object) => panggil(j, x as Record<string, unknown>)) as Panggil);
  return { hp, server, ubah, terima, kirim };
}

test('sambungan acak, diubah dan dihapus di tengah jalan: isi server akhirnya sama persis dengan yang dilihat pengguna', async () => {
  let benih = 7;
  const acak = () => (benih = (benih * 48271) % 2147483647) / 2147483647;
  for (let putaran = 0; putaran < 300; putaran++) {
    const { hp, server, ubah, terima, kirim } = dunia();
    const harap = new Map<string, number>();
    const usik = async () => {
      const id = String(Math.floor(acak() * 8));
      if (!harap.has(id) || !hp.has(id)) return;
      if (acak() < 0.4) { await ubah(id, (a) => a && dihapus(a)); harap.delete(id); }
      else { const n = Math.ceil(acak() * 9999); await ubah(id, (a) => a && denganIsi(a, isi(n))); harap.set(id, n); }
    };
    for (let i = 0; i < 8; i++) { hp.set(String(i), antre(String(i))); harap.set(String(i), 1000); }
    for (let coba = 0; coba < 12; coba++) {
      if (acak() < 0.5) await usik();
      await kirim(async (j, x) => {
        const nasib = acak();
        if (nasib < 0.15) throw new TidakTerjangkau(); // tidak sampai
        const jawab = terima(j, x);
        if (acak() < 0.3) await usik();
        if (nasib < 0.3) throw new TidakTerjangkau(); // sampai, jawabannya hilang
        if (nasib < 0.4) throw new TidakTerjangkau(502);
        return jawab;
      }).catch((e) => assert.ok(e instanceof TidakTerjangkau));
    }
    for (let i = 0; i < 3; i++) await kirim(terima);
    assert.ok([...hp.values()].every((a) => a.terkirim && !a.ditolak));
    assert.deepEqual(new Map([...server].filter(([, x]) => !x.hapus).map(([id, x]) => [id, x.nominal] as const).sort()), new Map([...harap].sort()), `putaran ${putaran}`);
  }
});

test('yang ditolak tidak hilang dan tidak menahan yang lain, lalu terkirim setelah diperbaiki', async () => {
  const { hp, server, ubah, terima, kirim } = dunia();
  hp.set('1', antre('1', { isi: isi(1, { dompetId: 'arsip' }) }));
  hp.set('2', antre('2'));
  const tegas = (j: string, x: Record<string, unknown>) => { if (x.dompetId === 'arsip') throw new Ditolak('Pilih dompetnya dulu.', 400); return terima(j, x); };
  await kirim(tegas);
  assert.equal(hp.get('1')?.ditolak, 'Pilih dompetnya dulu.');
  assert.deepEqual([...server.keys()], ['2']);
  await kirim(() => assert.fail('yang ditolak dan yang terkirim tidak dikirim lagi'));
  await ubah('1', (a) => a && denganIsi(a, isi(5)));
  await kirim(tegas);
  assert.equal(server.get('1')?.nominal, 5);
});

test('sesi berakhir atau server mati menghentikan pengiriman tanpa membuang apa pun', async () => {
  for (const galat of [new SesiBerakhir(), new TidakTerjangkau()]) {
    const { hp, kirim } = dunia();
    for (const i of ['1', '2', '3']) hp.set(i, antre(i));
    let kali = 0;
    await assert.rejects(kirim(() => { kali++; throw galat; }));
    assert.equal(kali, 1);
    assert.equal(hp.size, 3);
  }
});

test('belum pernah dikirim lalu dihapus: langsung dibuang', () => {
  assert.equal(dihapus(antre('1')), undefined);
  assert.equal(dihapus(antre('1', { dicoba: true }))?.hapus, true);
});

const t = (x: Partial<Transaksi>): Transaksi => ({ id: 's', jenis: 'keluar', nominal: 300, dompetId: 'kas', dompetTujuanId: null, kategoriId: 'makan', tanggal: '2026-12-29', catatan: '', oleh: 'Ibu', milikku: true, dibuat: '2026-12-29T00:00:00Z', ...x });
const data: Data = {
  user: { name: 'Ibu', username: 'ibu', role: 'anggota' }, periode: { nama: '2026-12', mulai: '2026-12-01', selesai: '2026-12-31' }, awalBulan: { sekarang: 1, berikutnya: 25 },
  dompet: ['kas', 'bank'].map((id) => ({ id, nama: id, hewan: 'ayam', saldoAwal: 0, saldo: 10_000, arsip: false })), kategori: [], transaksi: [t({})],
};
const saldo = (d: Data) => d.dompet.map((x) => x.saldo);

test('saldo offline ikut antrean, dan tidak menghitung dua kali yang sudah sampai', () => {
  const kini = '2026-12-29';
  assert.deepEqual(saldo(gabung(data, [], kini)), [10_000, 10_000]);
  const g = gabung(data, [antre('1'), antre('2', { isi: isi(2000, { jenis: 'masuk', dompetId: 'bank' }) }), antre('3', { isi: isi(500, { jenis: 'pindah', dompetTujuanId: 'bank', tanggal: '2026-12-30' }) })], kini);
  assert.deepEqual(saldo(g), [8500, 12_500]);
  assert.deepEqual(g.transaksi.map((x) => x.id), ['3', '2', '1', 's']);
  assert.ok(g.transaksi[0].belumTerkirim && g.transaksi[0].oleh === 'Ibu');
  // "s" sudah ada di server dengan nominal 300, lalu diubah menjadi 1000 atau dihapus di perangkat ini.
  assert.deepEqual(saldo(gabung(data, [antre('s', { dicoba: true, diubah: true })], kini)), [9300, 10_000]);
  const h = gabung(data, [antre('s', { dicoba: true, hapus: true })], kini);
  assert.deepEqual([saldo(h), h.transaksi], [[10_300, 10_000], []]);
  assert.deepEqual(saldo(data), [10_000, 10_000], 'data asli tidak berubah');
});

test('bulan berganti saat offline', () => {
  assert.deepEqual(gabung(data, [], '2027-01-24').periode, { nama: '2027-01', mulai: '2027-01-01', selesai: '2027-01-24' });
  assert.equal(gabung(data, [], '2027-01-25').periode.nama, '2027-02');
});

test('teks keadaan', () => {
  const x = { status: 'Offline', belum: 3, ditolak: 1 } as const;
  assert.equal(teksSinkron(x), 'Offline · 3 belum terkirim');
  assert.equal(teksSinkron({ ...x, status: 'Tersambung' }), '1 perlu diperbaiki');
  assert.equal(teksSinkron({ status: 'Tersambung', belum: 0, ditolak: 0 }), 'Tersinkron');
});
