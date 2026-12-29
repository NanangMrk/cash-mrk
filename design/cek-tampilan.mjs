// Membandingkan layar aplikasi dengan mockup di browser yang sama.
// Pakai:  node design/cek-tampilan.mjs [alamat] [nama-layar ...]
// Contoh: node design/cek-tampilan.mjs http://localhost:5173 03-beranda
// Perlu:  npm i -D playwright pixelmatch pngjs && npx playwright install chromium
import { chromium } from 'playwright';
import pixelmatch from 'pixelmatch';
import { PNG } from 'pngjs';
import { readdirSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const di = dirname(fileURLToPath(import.meta.url));
const [alamat = 'http://localhost:5173', ...pilih] = process.argv.slice(2);
const BATAS = 0.3; // persen piksel berbeda yang masih diterima
const hasil = join(di, 'hasil-cek');
mkdirSync(hasil, { recursive: true });

const layar = readdirSync(join(di, 'mockup')).filter((f) => f.endsWith('.html')).map((f) => f.slice(0, -5))
  .filter((n) => !pilih.length || pilih.includes(n));
if (!layar.length) { console.error('Nama layar tidak ditemukan di design/mockup.'); process.exit(2); }

const browser = await chromium.launch();
let gagal = 0;
for (const n of layar) {
  const hp = !n.startsWith('2');
  const viewport = hp ? { width: 393, height: 852 } : { width: 1280, height: 860 };
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 2, reducedMotion: 'reduce' });
  const foto = async (url) => {
    const p = await ctx.newPage();
    const r = await p.goto(url, { waitUntil: 'load' });
    if (r && !r.ok()) throw new Error(`HTTP ${r.status()} di ${url}`);
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(400);
    const b = await p.screenshot();
    await p.close();
    return PNG.sync.read(b);
  };
  try {
    const a = await foto(pathToFileURL(join(di, 'mockup', `${n}.html`)).href);
    const b = await foto(`${alamat.replace(/\/$/, '')}/pratinjau/${n}`);
    // Status bar milik HP, jadi 40 px teratas tidak ikut dibandingkan.
    if (hp) for (const g of [a, b]) g.data.fill(255, 0, g.width * 80 * 4);
    const d = new PNG({ width: a.width, height: a.height });
    const beda = pixelmatch(a.data, b.data, d.data, a.width, a.height, { threshold: 0.1 });
    const persen = (beda / (a.width * a.height)) * 100;
    writeFileSync(join(hasil, `${n}-aplikasi.png`), PNG.sync.write(b));
    writeFileSync(join(hasil, `${n}-beda.png`), PNG.sync.write(d));
    const ok = persen <= BATAS;
    if (!ok) gagal++;
    console.log(`${ok ? 'COCOK ' : 'BEDA  '} ${n}  ${persen.toFixed(2)}%`);
  } catch (e) { gagal++; console.log(`GAGAL  ${n}  ${e.message.split('\n')[0]}`); }
  await ctx.close();
}
await browser.close();
console.log(gagal ? `${gagal} layar perlu diperbaiki. Lihat design/hasil-cek/.` : 'Semua layar cocok.');
process.exit(gagal ? 1 : 0);
