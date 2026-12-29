/** Membuat logo dari celengan ayam dan koin yang sudah ada: ikon APK, layar pembuka, ikon web. Jalankan: node design/logo/buat-logo.mjs */
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright';

const DESIGN = join(import.meta.dirname, '..');
const WEB = join(DESIGN, '../apps/web');
const RES = join(WEB, 'android/app/src/main/res');
const isi = (f) => readFileSync(join(DESIGN, 'celengan', f), 'utf8').replace(/<metadata>[\s\S]*?<\/metadata>/, '').replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
const huruf = readFileSync(join(DESIGN, 'font/plus-jakarta-sans-latin.woff2')).toString('base64');

// Kanvas 108 seperti ikon adaptif Android: 72 di tengah yang terlihat, gambar di dalam lingkaran 66.
const latar = `<defs><pattern id="k" width="64" height="64" patternUnits="userSpaceOnUse" patternTransform="translate(54 54) scale(.42) translate(-32 -32)"><g fill="#DDF1E6">${
  [45, 135, 225, 315].map((r) => `<ellipse cx="32" cy="15.36" rx="8.32" ry="13.44" transform="rotate(${r} 32 32)"/>`).join('')
}<circle cx="32" cy="32" r="2.56"/></g></pattern></defs><rect width="108" height="108" fill="#0E735A"/><rect width="108" height="108" fill="url(#k)" opacity=".1"/>`;
// Koin digambar dulu, jadi terlihat masuk ke lubang di punggung ayam.
const ayam = `<svg x="24.5" y="25.5" width="58" height="58" viewBox="0 0 200 200" overflow="visible"><g transform="translate(117 72) scale(1.3) translate(-20 -20)">${isi('koin.svg')}</g>${isi('ayam-senang.svg')}</svg>`;
// Siluet satu warna untuk ikon bertema: mata, sayap, dan lubang koin dilubangi.
const badan = isi('ayam-senang.svg');
const lubang = badan.match(/<[^>]+(?:d="M88 126|x="114" y="90"|stroke="#1F2A25")[^>]*>/g);
if (lubang?.length !== 3) throw new Error('Mata, sayap, atau lubang koin di ayam-senang.svg berubah.');
const siluet = `<defs><filter id="putih"><feColorMatrix values="0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 1 0"/></filter><filter id="hitam"><feColorMatrix values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0"/></filter><mask id="m" maskUnits="userSpaceOnUse" x="0" y="0" width="200" height="200"><g filter="url(#putih)">${badan}</g><g filter="url(#hitam)">${lubang.map((x) => x.replace(/\/?>$/, '/>')).join('')}</g></mask></defs>`;
const satuWarna = `<svg x="24.5" y="25.5" width="58" height="58" viewBox="0 0 200 200">${siluet}<rect width="200" height="200" fill="#fff" mask="url(#m)"/></svg>`;
const TERLIHAT = '18 18 72 72';

const b = await chromium.launch();
const p = await b.newPage();
async function simpan(berkas, px, gambar, kotak = '0 0 108 108') {
  mkdirSync(join(berkas, '..'), { recursive: true });
  await p.setViewportSize({ width: px, height: px });
  await p.setContent(`<style>@font-face{font-family:'Plus Jakarta Sans';src:url(data:font/woff2;base64,${huruf});font-weight:200 800}body{margin:0}svg{display:block}</style><svg width="${px}" height="${px}" viewBox="${kotak}">${gambar}</svg>`);
  await p.evaluate(() => document.fonts.ready);
  await p.screenshot({ path: berkas, omitBackground: true });
}
for (const [nama, kali] of [['mdpi', 1], ['hdpi', 1.5], ['xhdpi', 2], ['xxhdpi', 3], ['xxxhdpi', 4]]) {
  await simpan(join(RES, `mipmap-${nama}/ic_launcher_background.png`), 108 * kali, latar);
  await simpan(join(RES, `mipmap-${nama}/ic_launcher_foreground.png`), 108 * kali, ayam);
  await simpan(join(RES, `mipmap-${nama}/ic_launcher_monochrome.png`), 108 * kali, satuWarna);
}
await simpan(join(RES, 'drawable-nodpi/pembuka.png'), 864, ayam);
await simpan(join(WEB, 'public/ikon.png'), 192, latar + ayam, TERLIHAT);
await simpan(join(DESIGN, 'logo/logo.png'), 1024, latar + ayam, TERLIHAT);
await b.close();
