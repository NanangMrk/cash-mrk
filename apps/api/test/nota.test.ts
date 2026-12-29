import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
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
const hariIni = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Jakarta' });
const isi = (x: object = {}) => ({
  id: randomUUID(), jenis: 'keluar', nominal: 50_000, dompetId: 'kas', kategoriId: 'keluar-belanja-dapur', tanggal: hariIni, catatan: 'Toko Sumber Rejeki', ...x,
});

const foto = (isi = 'nota') => `data:image/jpeg;base64,${Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.from(isi.repeat(100))]).toString('base64')}`;
const kirimFoto = async (token = ibu, isiFoto = foto()) => {
  const id = randomUUID();
  assert.equal((await minta(token, 'nota', { id, foto: isiFoto })).status, 200);
  return id;
};
const catatanku = async (id: string) => (await data()).transaksi.find((t: { id: string }) => t.id === id);
const HASIL = {
  toko: 'Toko Sumber Rejeki', tanggal: null, total: 185_000, diskon: 5_000, biaya: 0,
  item: [{ nama: 'Beras 5 kg', jumlah: 1, harga: 74_500, subtotal: 74_500 }, { nama: 'Telur', jumlah: 0.5, harga: null, subtotal: 115_500 }],
};

// Penyedia palsu: permintaan ke luar tidak pernah benar-benar keluar dari uji ini.
type Kiriman = { url: string; headers: Record<string, string>; body: any };
const asli = globalThis.fetch;
let kiriman: Kiriman[] = [];
let ocr: () => Response = () => { throw new TypeError('fetch failed'); };
let jawab: () => Response | Promise<Response> = () => { throw new Error('belum diatur'); };
globalThis.fetch = (async (url: string, opsi: RequestInit) => {
  if (String(url) === 'http://127.0.0.1:3001') return ocr();
  if (String(url).startsWith('http://127.0.0.1:')) return asli(url, opsi);
  kiriman.push({ url, headers: opsi.headers as Record<string, string>, body: JSON.parse(opsi.body as string) });
  return jawab();
}) as typeof fetch;
const json = (x: unknown, status = 200) => new Response(JSON.stringify(x), { status });
const BUNGKUS: Record<string, (teks: string) => object> = {
  gemini: (text) => ({ id: 'i', status: 'completed', steps: [{ type: 'thought', summary: [] }, { type: 'model_output', content: [{ type: 'text', text }] }] }),
  claude: (text) => ({ stop_reason: 'end_turn', content: [{ type: 'thinking', thinking: '' }, { type: 'text', text }] }),
  openai: (text) => ({ status: 'completed', output: [{ type: 'reasoning' }, { type: 'message', content: [{ type: 'output_text', text }] }] }),
};
BUNGKUS.grok = BUNGKUS.openai;
BUNGKUS.deepseek = BUNGKUS.openrouter = (content) => ({ choices: [{ finish_reason: 'stop', message: { content } }] });
BUNGKUS.mistral = (text) => ({ choices: [{ finish_reason: 'stop', message: { content: [{ type: 'thinking', thinking: [] }, { type: 'text', text }] } }] });
const tiruan = (x: unknown, penyedia = 'claude') => { jawab = () => json(BUNGKUS[penyedia](JSON.stringify(x))); };
const KUNCI = { gemini: 'kunci-gemini-rahasia-aaaa1111', claude: 'kunci-claude-rahasia-bbbb2222', openai: 'kunci-openai-rahasia-cccc3333', deepseek: 'kunci-deepseek-rahasia-dddd4444', grok: 'kunci-grok-rahasia-eeee5555', mistral: 'kunci-mistral-rahasia-ffff6666', openrouter: 'kunci-openrouter-rahasia-gggg7777' };
const pakai = async (id: keyof typeof KUNCI, model = 'model-uji-1') => {
  assert.equal((await minta(admin, `pembaca/${id}`, { kunci: KUNCI[id], model })).status, 200);
  assert.equal((await minta(admin, 'pembaca', { mode: 'ai' })).status, 200);
};

test('foto terkirim ulang lalu dicatat: satu nota, satu catatan, fotonya sama persis', async () => {
  const id = await kirimFoto();
  assert.equal((await minta(ibu, 'nota', { id, foto: foto('lain') })).status, 200);
  assert.equal((await minta(ibu, `nota/${id}`)).data.ada, true);
  const x = isi({ notaId: id });
  const jawab = await Promise.all([minta(ibu, 'transaksi', x), minta(ibu, 'transaksi', x), minta(ibu, 'transaksi', x)]);
  assert.deepEqual(jawab.map((r) => r.status), [200, 200, 200]);
  assert.equal((await catatanku(x.id)).notaId, id);
  assert.equal(await db.transaction.count({ where: { id: x.id } }), 1);
  assert.equal((await minta(kakak, `nota/${id}/foto`)).data.foto, foto(), 'yang sudah dicatat bisa dilihat sekeluarga');
});

test('nota tidak bisa dipakai dua kali, dipakai orang lain, atau dicatat sebelum fotonya sampai', async () => {
  const id = await kirimFoto();
  assert.equal((await minta(kakak, 'transaksi', isi({ notaId: id }))).status, 400);
  assert.equal((await minta(ibu, 'transaksi', isi({ notaId: randomUUID() }))).status, 400);
  assert.equal((await minta(ibu, 'transaksi', isi({ notaId: id }))).status, 200);
  const kedua = isi({ notaId: id });
  assert.match((await minta(ibu, 'transaksi', kedua)).data.pesan, /sudah dicatat/);
  assert.equal(await catatanku(kedua.id), undefined);
});

test('foto hanya untuk yang sudah masuk; yang belum dicatat hanya untuk pemotretnya', async () => {
  const id = await kirimFoto();
  for (const jalur of [`nota/${id}`, `nota/${id}/foto`]) assert.equal((await minta(undefined, jalur)).status, 401);
  assert.equal((await minta(undefined, 'nota', { id: randomUUID(), foto: foto() })).status, 401);
  assert.equal((await minta(kakak, `nota/${id}/foto`)).status, 400);
  assert.equal((await minta(kakak, `nota/${id}`)).data.ada, false);
  assert.equal((await minta(kakak, 'nota', { id, foto: foto('x') })).status, 400);
  assert.equal((await minta(ibu, `nota/${id}/foto`)).status, 200);
});

test('yang bukan foto JPEG dan ID yang aneh ditolak, tidak ada berkas tertulis di luar foldernya', async () => {
  for (const x of ['', 'halo', `data:image/svg+xml;base64,${Buffer.from('<svg/>'.repeat(50)).toString('base64')}`, 5, null])
    assert.equal((await minta(ibu, 'nota', { id: randomUUID(), foto: x })).status, 400);
  for (const id of ['../../kabur', '', 7, null]) assert.equal((await minta(ibu, 'nota', { id, foto: foto() })).status, 400);
  assert.equal(existsSync(join(folder, 'kabur.jpg')) || existsSync(join(folder, '..', 'kabur.jpg')), false);
  assert.equal((await minta(ibu, 'nota', { id: randomUUID(), foto: foto('besar'.repeat(6000)) })).status, 200, 'foto 3 MB');
  assert.equal((await minta(ibu, 'transaksi', isi({ catatan: 'x'.repeat(200_000) }))).status, 413, 'jalur lain tetap 100 kB');
});

test('dibaca sekali: hasilnya disimpan, dibaca lagi tidak menggandakan item', async () => {
  await pakai('claude');
  kiriman = [];
  tiruan(HASIL);
  const id = await kirimFoto();
  const dua = await Promise.all([minta(ibu, `nota/${id}/baca`, {}), minta(ibu, `nota/${id}/baca`, {})]);
  for (const r of dua) assert.deepEqual(r.data.hasil, HASIL);
  tiruan({ ...HASIL, total: 1 });
  assert.equal(kiriman.length, 1, 'dua permintaan bersamaan hanya dibayar sekali');
  assert.deepEqual((await minta(ibu, `nota/${id}/baca`, {})).data.hasil, HASIL);
  assert.equal(await db.receiptItem.count({ where: { receiptId: id } }), 2);
  assert.equal((await minta(kakak, `nota/${id}/baca`, {})).status, 400);
  assert.equal((await data()).transaksi.some((t: { notaId: string }) => t.notaId === id), false, 'hasil baca tidak pernah tercatat sendiri');
});

test('gagal terbaca tetap bisa dicatat manual, dan tanpa mesin aplikasinya tahu', async () => {
  tiruan(null);
  const id = await kirimFoto();
  assert.equal((await minta(ibu, `nota/${id}/baca`, {})).data.hasil, null);
  const x = isi({ notaId: id });
  assert.equal((await minta(ibu, 'transaksi', x)).status, 200);
  assert.equal((await catatanku(x.id)).notaId, id);
  assert.equal((await data()).bacaNota, true);
  await minta(admin, 'pembaca', { mode: 'manual' });
  assert.equal((await data()).bacaNota, false);
  assert.equal((await minta(ibu, `nota/${await kirimFoto()}/baca`, {})).status, 400);
});

test('semua penyedia: alamat, kunci, dan foto benar, hasilnya sama', async () => {
  const ALAMAT = { gemini: 'https://generativelanguage.googleapis.com/', claude: 'https://api.anthropic.com/', openai: 'https://api.openai.com/',
    deepseek: 'https://api.deepseek.com/', grok: 'https://api.x.ai/', mistral: 'https://api.mistral.ai/', openrouter: 'https://openrouter.ai/' };
  for (const id of Object.keys(ALAMAT) as (keyof typeof ALAMAT)[]) {
    await pakai(id, `model/${id}`);
    tiruan(HASIL, id);
    kiriman = [];
    const { status, data: r } = await minta(admin, 'nota/tes', { foto: foto() });
    assert.equal(status, 200);
    assert.deepEqual(r.hasil, HASIL, id);
    const [k] = kiriman;
    assert.ok(k.url.startsWith(ALAMAT[id]));
    assert.equal(k.body.model, `model/${id}`);
    assert.ok(JSON.stringify(k.body).includes(foto().split(',')[1]), 'fotonya ikut');
    assert.ok(Object.values(k.headers).some((h) => h.includes(KUNCI[id])));
    for (const lain of Object.values(KUNCI)) assert.ok(!k.url.includes(lain) && !JSON.stringify(k.body).includes(lain), 'kunci hanya di header');
    if (['gemini', 'openai', 'grok'].includes(id)) assert.equal(k.body.store, false);
    if (id === 'openrouter') assert.equal(k.body.provider.data_collection, 'deny');
  }
});

test('API key: hanya admin, tidak pernah dikirim balik, terkunci di database, tidak masuk log', async () => {
  await pakai('claude');
  for (const [j, b] of [['pembaca'], ['pembaca', { mode: 'manual' }], ['pembaca/claude', { hapus: true }], ['nota/tes', { foto: foto() }]] as [string, object?][]) {
    assert.equal((await minta(ibu, j, b)).status, 403, j);
    assert.equal((await minta(undefined, j, b)).status, 401, j);
  }
  const jawaban = JSON.stringify([await minta(admin, 'pembaca'), await minta(ibu, 'data')]);
  assert.ok(jawaban.includes('"akhirKunci":"2222"'));
  const log: string[] = [];
  const lama = console.error;
  console.error = (...x) => { log.push(x.join(' ')); };
  jawab = () => json({ error: { type: 'authentication_error', message: `Incorrect API key: ${KUNCI.claude}` } }, 401);
  const tolak = await minta(admin, 'nota/tes', { foto: foto() });
  console.error = lama;
  assert.match(tolak.data.pesan, /API key ditolak Claude/);
  assert.match((await minta(admin, 'pembaca')).data.galat, /API key ditolak/);
  const berkas = readdirSync(folder).filter((f) => f.startsWith('cashflow.db')).map((f) => readFileSync(join(folder, f), 'latin1')).join('');
  for (const k of Object.values(KUNCI)) for (const tempat of [jawaban, log.join(), JSON.stringify(tolak), berkas]) assert.ok(!tempat.includes(k));
});

test('gangguan singkat dicoba sekali lagi; yang tetap gagal tidak menandai notanya', async () => {
  await pakai('openai');
  let n = 0;
  jawab = () => (n++ ? json(BUNGKUS.openai(JSON.stringify(HASIL))) : json({}, 503));
  const id = await kirimFoto();
  assert.deepEqual((await minta(ibu, `nota/${id}/baca`, {})).data.hasil, HASIL);
  assert.equal(n, 2);
  jawab = () => { throw new TypeError('fetch failed'); };
  const lain = await kirimFoto();
  assert.match((await minta(ibu, `nota/${lain}/baca`, {})).data.pesan, /tidak bisa menghubungi OpenAI/);
  assert.equal((await db.receipt.findUniqueOrThrow({ where: { id: lain } })).status, 'baru');
  assert.equal((await minta(ibu, 'transaksi', isi({ notaId: lain }))).status, 200, 'tetap bisa dicatat manual');
  for (const x of [{ status: 'incomplete', output: [] }, { status: 'completed', output: [{ type: 'message', content: [{ type: 'refusal', refusal: 'x' }] }] }, BUNGKUS.openai('{"toko":'), BUNGKUS.openai('[]')]) {
    jawab = () => json(x);
    assert.equal((await minta(admin, 'nota/tes', { foto: foto() })).data.hasil, null);
  }
});

test('hasil yang aneh dibersihkan, bukan diteruskan', async () => {
  await pakai('claude');
  tiruan({ toko: ' x '.repeat(80), tanggal: '2099-01-01', total: -5, diskon: -2000, biaya: 'a', item: [{ nama: 'Roti', jumlah: -1, harga: 1e30, subtotal: 9999.6 }, { nama: '', subtotal: 1 }, { nama: 'Y', subtotal: 'z' }, null] });
  const { hasil } = (await minta(admin, 'nota/tes', { foto: foto() })).data;
  assert.equal(hasil.toko.length, 100);
  assert.deepEqual({ ...hasil, toko: '' }, { toko: '', tanggal: null, total: null, diskon: 2000, biaya: 0, item: [{ nama: 'Roti', jumlah: null, harga: null, subtotal: 10000 }] });
  tiruan({ toko: 'Bukan nota', tanggal: '2026-02-30', total: null, diskon: 0, biaya: 0, item: [] });
  assert.equal((await minta(admin, 'nota/tes', { foto: foto() })).data.hasil, null);
});

test('batas per bulan tidak bisa dilewati, juga oleh permintaan bersamaan', async () => {
  await pakai('claude');
  tiruan(HASIL);
  const { terpakai } = (await minta(admin, 'pembaca')).data;
  assert.equal((await minta(admin, 'pembaca', { batas: terpakai + 3 })).status, 200);
  kiriman = [];
  const r = await Promise.all(Array.from({ length: 8 }, () => minta(admin, 'nota/tes', { foto: foto() })));
  assert.equal(r.filter((x) => x.status === 200).length, 3);
  assert.equal(kiriman.length, 3);
  assert.equal((await data()).bacaNota, false, 'HP langsung ke isian manual');
  for (const batas of [0, -1, 1.5, '5', 10_001]) assert.equal((await minta(admin, 'pembaca', { batas })).status, 400);
  await minta(admin, 'pembaca', { batas: 10_000 });
});

test('mode AI perlu API key; menghapus penyedia aktif mematikannya, juga saat penyedia lain diisi', async () => {
  for (const id of Object.keys(KUNCI)) await minta(admin, `pembaca/${id}`, { hapus: true });
  assert.equal((await minta(admin, 'pembaca', { mode: 'ai' })).status, 400);
  assert.equal((await minta(admin, 'pembaca/claude', { model: 'm-1' })).status, 400);
  assert.equal((await minta(admin, 'pembaca/lain', { model: 'm-1', kunci: KUNCI.claude })).status, 400);
  assert.equal((await minta(admin, 'pembaca/claude', { model: 'm-1', kunci: `${KUNCI.claude}\r\nx: y` })).status, 400);
  await pakai('claude');
  assert.equal((await minta(admin, 'pembaca/claude', { model: 'm-2' })).status, 200, 'ganti model tanpa mengisi ulang kunci');
  assert.equal((await data()).bacaNota, true);
  await minta(admin, 'pembaca/claude', { hapus: true });
  await minta(admin, 'pembaca/gemini', { model: 'm-1', kunci: KUNCI.gemini });
  assert.equal((await data()).bacaNota, false);
  const p = (await minta(admin, 'pembaca')).data;
  assert.deepEqual([p.mode, p.penyedia.filter((x: { aktif: boolean }) => x.aktif).map((x: { id: string }) => x.id)], ['manual', ['gemini']]);
});

test('nota yang dibuang hilang dari server; yang sudah dicatat dan milik orang lain tidak', async () => {
  const [buang, dicatat, lama] = [await kirimFoto(), await kirimFoto(), await kirimFoto()];
  await minta(ibu, 'transaksi', isi({ notaId: dicatat }));
  const ada = (id: string) => existsSync(join(folder, 'nota', `${id}.jpg`));
  await minta(kakak, `nota/${buang}/buang`, {});
  await minta(ibu, `nota/${dicatat}/buang`, {});
  assert.ok(ada(buang) && ada(dicatat));
  await minta(ibu, `nota/${buang}/buang`, {});
  assert.equal(ada(buang) || (await minta(ibu, `nota/${buang}`)).data.ada, false);
  await db.receipt.updateMany({ where: { id: { in: [lama, dicatat] } }, data: { createdAt: new Date(Date.now() - 31 * 86400_000) } });
  await (await import('../src/nota.ts')).buangNotaLama();
  assert.deepEqual([ada(lama), ada(dicatat)], [false, true]);
});

test('galat OpenRouter di dalam jawaban 200 tetap dikenali', async () => {
  await pakai('openrouter');
  jawab = () => json({ error: { code: 402, message: 'Insufficient credits' } });
  assert.match((await minta(admin, 'nota/tes', { foto: foto() })).data.pesan, /Saldo di OpenRouter habis/);
});

test('mode lokal dan cadangan: foto hanya keluar bila modenya memang mengirim, dan AI yang gagal digantikan', async () => {
  const kotak = (y: number, x: number) => [[x, y], [x + 90, y], [x + 90, y + 20], [x, y + 20]];
  const tulisan = [['TOKO LOKAL', 0, 0], ['GULA', 40, 0], ['17.500', 40, 200], ['TOTAL', 80, 0], ['17.500', 80, 200]].map(([teks, y, x]) => ({ teks, skor: 0.9, kotak: kotak(y as number, x as number) }));
  ocr = () => json({ tulisan });
  await pakai('claude');
  const terpakai = async () => (await minta(admin, 'pembaca')).data.terpakai;
  const [awal, tes] = [await terpakai(), async () => (await minta(admin, 'nota/tes', { foto: foto() })).data];

  await minta(admin, 'pembaca', { mode: 'lokal' });
  kiriman = [];
  const id = await kirimFoto();
  assert.equal((await minta(ibu, `nota/${id}/baca`, {})).data.hasil.total, 17_500);
  assert.equal((await db.receipt.findUniqueOrThrow({ where: { id } })).engine, 'lokal');
  assert.deepEqual([kiriman.length, await terpakai()], [0, awal], 'mode lokal tidak mengirim apa pun');

  await minta(admin, 'pembaca', { mode: 'cadangan' });
  tiruan(HASIL);
  assert.deepEqual([(await tes()).lokal, kiriman.length], [false, 1], 'AI didahulukan');
  jawab = () => json({}, 401);
  assert.deepEqual([(await tes()).hasil.toko, kiriman.length], ['TOKO LOKAL', 2]);
  tiruan({ item: [] });
  assert.equal((await tes()).lokal, true, 'AI tidak menemukan isi nota');
  await minta(admin, 'pembaca', { batas: 1 });
  assert.equal((await data()).bacaNota, true, 'batas habis tetap dibaca lokal');
  assert.equal((await tes()).lokal, true);
  assert.equal(kiriman.length, 3);
  await minta(admin, 'pembaca', { batas: 10_000 });

  await minta(admin, 'pembaca/claude', { hapus: true });
  assert.equal((await minta(admin, 'pembaca')).data.mode, 'lokal', 'cadangan tanpa penyedia menjadi lokal');
  ocr = () => { throw new TypeError('fetch failed'); };
  const mati = await kirimFoto();
  assert.match((await minta(ibu, `nota/${mati}/baca`, {})).data.pesan, /Pembaca lokal/);
  assert.equal((await minta(ibu, 'transaksi', isi({ notaId: mati }))).status, 200);
});
