/** Mengubah tulisan hasil OCR menjadi isi nota. Yang tidak ketemu dibiarkan kosong, bukan ditebak. */

/** `kotak`: empat sudut berurutan mulai kiri atas, searah jarum jam. */
export type Tulisan = { teks: string; skor: number; kotak: [number, number][] };
type Baris = { teks: string; skor: number; kiri: number; kanan: number };

const tengah = (a: number[]) => [...a].sort((x, y) => x - y)[a.length >> 1];

/** Potongan yang sejajar digabung jadi satu baris, juga kalau fotonya miring. */
export function susunBaris(tulisan: Tulisan[]): Baris[] {
  if (!tulisan.length) return [];
  const isi = tulisan.map((t) => {
    const [a, b, c, d] = t.kotak;
    const [dx, dy] = [(b[0] + c[0] - a[0] - d[0]) / 2, (b[1] + c[1] - a[1] - d[1]) / 2];
    return { t, x: (a[0] + b[0] + c[0] + d[0]) / 4, y: (a[1] + b[1] + c[1] + d[1]) / 4, landai: dy / Math.max(dx, 1), bobot: dx * dx, tinggi: Math.hypot(d[0] - a[0], d[1] - a[1]), kiri: Math.min(a[0], d[0]), kanan: Math.max(b[0], c[0]) };
  });
  // Kemiringan dianggap berubah lurus dari atas ke bawah, karena foto dari samping membuat barisnya tidak sejajar.
  const acuan = tengah(isi.map((i) => i.landai));
  const pakai = isi.filter((i) => Math.abs(i.landai - acuan) < 0.05);
  const rata = (f: (i: (typeof isi)[0]) => number) => pakai.reduce((n, i) => n + f(i) * i.bobot, 0) / pakai.reduce((n, i) => n + i.bobot, 0);
  const [yRata, landaiRata, xTengah] = [rata((i) => i.y), rata((i) => i.landai), rata((i) => i.x)];
  const sebar = rata((i) => (i.y - yRata) ** 2);
  const ubah = sebar > 1 ? rata((i) => (i.y - yRata) * (i.landai - landaiRata)) / sebar : 0;
  for (const i of isi) i.y -= (landaiRata + ubah * (i.y - yRata)) * (i.x - xTengah);
  isi.sort((a, b) => a.y - b.y);
  const batas = tengah(isi.map((i) => i.tinggi)) * 0.55;
  const baris: (typeof isi)[] = [];
  for (const i of isi) {
    const akhir = baris.at(-1);
    if (akhir && i.y - akhir.reduce((n, k) => n + k.y, 0) / akhir.length < batas) akhir.push(i);
    else baris.push([i]);
  }
  return baris.map((b) => {
    b.sort((a, k) => a.x - k.x);
    return { teks: b.map((i) => i.t.teks.trim()).join('  '), skor: Math.min(...b.map((i) => i.t.skor)), kiri: Math.min(...b.map((i) => i.kiri)), kanan: Math.max(...b.map((i) => i.kanan)) };
  });
}

const BULAN = ['JAN', 'FEB', 'MAR', 'APR', 'ME', 'JUN', 'JUL', 'A', 'SEP', 'O', 'NOV', 'DE'];
function cariTanggal(teks: string) {
  const jadi = (y: string, m: number, d: string) => `${y.length === 2 ? `20${y}` : y}-${String(m).padStart(2, '0')}-${d.padStart(2, '0')}`;
  let c = /(?<!\d)(20\d\d)[-/.](\d\d)[-/.](\d\d)(?!\d)/.exec(teks);
  if (c) return jadi(c[1], Number(c[2]), c[3]);
  c = /(?<!\d)([0-3]?\d)\s?[-/.]\s?([01]?\d)\s?[-/.]\s?(20\d\d|\d\d)(?![\d.,]\d|\d{3})/.exec(teks);
  if (c && Number(c[2]) >= 1 && Number(c[2]) <= 12) return jadi(c[3], Number(c[2]), c[1]);
  c = /(?<!\d)([0-3]?\d)[\s-]*(JAN|FEB|MAR|APR|ME[IY]|JUN|JUL|A[GU][UGT]|SEP|[O0][KC]T|NOV|DE[SC])[A-Z]*[\s-]*(20\d\d|\d\d)(?!\d)/i.exec(teks);
  if (c) return jadi(c[3], BULAN.findIndex((b) => c![2].toUpperCase().replace('0', 'O').startsWith(b)) + 1, c[1]);
  return null;
}

/** Huruf yang tertukar dengan angka dibetulkan hanya di potongan berbentuk nominal. Dua nominal yang menempel dipisah. */
const betulkan = (teks: string) => teks.replace(/\S+/g, (k) => (
  /[.,]/.test(k) && /^[-(−]?(Rp\.?)?[\dOoIl|SB.,]+[)-]?$/.test(k) && (k.match(/\d/g)?.length ?? 0) * 2 >= k.replace(/Rp|[^\w|]/g, '').length
    ? k.replace(/^([-(−]?)Rp\.?/, '$1').replace(/[Oo]/g, '0').replace(/[Il|]/g, '1').replace(/S/g, '5').replace(/B/g, '8') : k)).replace(/([.,]\d{3})(?=\d{1,3}[.,]\d{3}(?!\d))/g, '$1 ');

const UANG = /(?<![\d.,\w])([-(−]\s?)?(?:Rp\.?\s?)?(\d{1,3}(?:[.,]\s?\d{3})+)(?:[.,]\d\d)?(?![\d\w]|[.,]\d)/gi;
type Uang = { n: number; di: number };
/** Sebagian mesin kasir mencetak nominal tanpa titik. Dipakai hanya bila di seluruh nota tidak ada yang bertitik. */
const POLOS = /(?<![\d.,:/\w-])([-(−]\s?)?(?:Rp\.?\s?)?([1-9]\d{2,7})(?:[.,]\d\d)?(?![\d\w:/-]|[.,]\d)/gi;
const cariUang = (teks: string, pola: RegExp): Uang[] => [...teks.matchAll(pola)].map((m) => ({ n: Number(m[2].replace(/\D/g, '')) * (m[1] ? -1 : 1), di: m.index }));

const kataKunci = (teks: string) => teks.toUpperCase().replace(/0/g, 'O').replace(/[1|]/g, 'I').replace(/[^A-Z]/g, '');
type Jenis = 'grand' | 'total' | 'subtotal' | 'diskon' | 'biaya' | 'abaikan';
function jenisBaris(teks: string): Jenis | null {
  const k = kataKunci(teks);
  if (/SUB?TOTAL|HARGAJUAL|JUMLAHHARGA/.test(k)) return 'subtotal';
  if (/DISKON|DISC|HEMAT|POTONGAN|VOUCHER|PROMO/.test(k)) return 'diskon';
  if (/TERMASUK|INCL|DPP|TOTALITEM|TOTALQTY|JUMLAHITEM/.test(k)) return 'abaikan';
  if (/GRANDTOTAL|TOTALBAYAR|TOTALBELANJA|TOTALTAGIHAN|TOTALAKHIR|HARUSDIBAYAR/.test(k)) return 'grand';
  if (/^(RP)?T[OQ]TA[LI]/.test(k)) return 'total';
  if (/^(PBI|PAJAK|PPN|TAX|SERVICE|SERVIS|LAYANAN|BIAYA|ONGKIR|ONGKOS|PEMBULATAN|ROUNDING)/.test(k)) return 'biaya';
  if (/^(TUNAI|CASH|BAYAR|KEMBALI|CHANGE|DEBIT|KREDIT|QRIS|CARD|KARTU|EDC|GOPAY|OVO|DANA|SHOPEEPAY)/.test(k)) return 'abaikan';
  return null;
}

const KEPALA = /^\W*(jl|jalan|telp|tlp|hp|wa|npwp|kasir|struk|nota|no|trx|id)\b/i;
const KALI = /^\W*(\d{1,4}(?:[.,]\d{1,3})?)\s*(?:PCS|PC|BH|KG|PAK|BKS|BTL)?\s*[xX×*@]\s*/;

export function uraikanNota(tulisan: Tulisan[]) {
  const semua = susunBaris(tulisan).map((b) => ({ ...b, teks: betulkan(b.teks) }));
  const pola = semua.filter((b) => cariUang(b.teks, UANG).length).length > 1 ? UANG : POLOS;
  // Lebar nota terlihat dari baris yang memuat nominal. Tulisan di samping luarnya bukan bagian nota.
  const isi = semua.filter((b) => cariUang(b.teks, pola).length);
  const [kiri, kanan] = [Math.min(...isi.map((b) => b.kiri)), Math.max(...isi.map((b) => b.kanan))];
  const baris = isi.length > 1 ? semua.filter((b) => b.kanan > kiri && b.kiri < kanan) : semua;
  const tanggal = baris.map((b) => cariTanggal(b.teks)).find(Boolean) ?? null;
  const toko = baris.slice(0, 5).map((b) => b.teks.trim())
    .find((t) => (t.match(/[A-Za-z]/g)?.length ?? 0) >= 4 && !cariTanggal(t) && !KEPALA.test(t)) ?? null;

  const item: { nama: string; jumlah: number | null; harga: number | null; subtotal: number }[] = [];
  let [diskon, biaya, namaLalu, ringkasan] = [0, 0, '', false];
  const dibayar: number[] = [];
  const total: { n: number; jenis: 'grand' | 'total' }[] = [];
  for (const { teks, skor } of baris) {
    const uang = cariUang(teks, pola);
    const akhir = uang.at(-1);
    const jenis = jenisBaris(teks);
    if (jenis) {
      if (jenis !== 'diskon' && (akhir || jenis !== 'abaikan')) ringkasan ||= item.length > 0;
      if (akhir) {
        if ((jenis === 'grand' || jenis === 'total') && akhir.n > 0 && skor >= 0.6) total.push({ n: akhir.n, jenis });
        else if (jenis === 'abaikan') dibayar.push(akhir.n);
        else if (!total.length && jenis === 'diskon') diskon += Math.abs(akhir.n);
        else if (!total.length && jenis === 'biaya') biaya += akhir.n;
      }
      namaLalu = '';
      continue;
    }
    if (ringkasan || (!item.length && (KEPALA.test(teks) || cariTanggal(teks)))) continue;
    if (!akhir) {
      namaLalu = cariTanggal(teks) || !/[A-Za-z]{2}/.test(teks) ? '' : teks.trim();
      continue;
    }
    if (akhir.n < 0) { // potongan harga di bawah barangnya
      diskon -= akhir.n;
      continue;
    }
    let kiri = teks.slice(0, akhir.di).replace(/(Rp\.?|=)?\s*$/i, '').trim();
    let harga = uang.length > 1 ? uang.at(-2)! : null;
    let jumlah: number | null = null;
    if (harga) kiri = kiri.slice(0, harga.di).trim();
    const kali = KALI.exec(harga ? `${kiri} ` : kiri);
    const depan = /^(\d{1,3})\s+(?=\D)/.exec(kiri);
    const belakang = /\s(\d{1,3}(?:[.,]\d{1,3})?)\s*[xX×*@]?$/.exec(kiri);
    const cocok = (n: string) => !harga || Math.abs(Number(n.replace(',', '.')) * harga.n - akhir.n) <= 1;
    if (kali) [jumlah, kiri] = [Number(kali[1].replace(',', '.')), kiri.slice(kali[0].length)];
    else if (harga && belakang && cocok(belakang[1])) [jumlah, kiri] = [Number(belakang[1].replace(',', '.')), kiri.slice(0, belakang.index)];
    else if (depan && !harga) [jumlah, kiri] = [Number(depan[1]), kiri.slice(depan[0].length)];
    else if (harga && /^\d{1,3}$/.test(kiri)) [jumlah, kiri] = [Number(kiri), ''];
    if ((jumlah && !cocok(String(jumlah))) || (harga && harga.n > akhir.n)) [jumlah, harga] = [null, null]; // salah satu angkanya salah baca
    const nama = /[A-Za-z]{2}/.test(kiri) ? kiri : namaLalu;
    namaLalu = '';
    // Baris yang sama dengan jumlah semua barang di atasnya adalah subtotal yang tulisannya salah baca.
    if (item.length > 1 && item.reduce((n, i) => n + i.subtotal, 0) === akhir.n) { ringkasan = true; continue; }
    if (nama) item.push({ nama: nama.replace(/(?<=[A-Z])0(?=[A-Z])/gi, 'O').replace(/(\s+\d*[.,]\d{3,})+$/, '').replace(/\s+/g, ' ').trim(), jumlah, harga: harga?.n ?? null, subtotal: akhir.n });
  }

  const pilih = total.findLast((t) => t.jenis === 'grand') ?? total.at(-1);
  const jumlahItem = item.reduce((n, i) => n + i.subtotal, 0);
  if (pilih) { // pajak yang sudah termasuk harga, atau diskon yang sudah dikurangkan dari barangnya
    if (biaya && jumlahItem - diskon === pilih.n) biaya = 0;
    else if (diskon && jumlahItem + biaya === pilih.n) diskon = 0;
  }
  // Sebagian nota hanya menulis "Bayar". Dipakai bila sama persis dengan hitungan barangnya; uang tunai biasanya lebih.
  const hitungan = jumlahItem - diskon + biaya;
  const cocokBayar = item.length && dibayar.includes(hitungan) ? hitungan : null;
  return { toko, tanggal, total: pilih?.n ?? cocokBayar, diskon, biaya, item };
}
