/** Celengan e-wallet dan bank: gambar orisinal, hanya warna dan namanya mengikuti merek. Gerakannya di index.css (`gerak-*`). */
type Merek = { nama: string; bentuk: 'dompet' | 'tas' | 'bulat' | 'gedung'; warna: string; gelap: string; huruf: number; hiasan: string; dibalik?: boolean };

const KREM = '#FFF3DC', TINTA = '#1D3A31', KUNING = '#F7B733', KUNING_GELAP = '#D98F14';
// `fill` di <g> wajib ada: <g> tanpa fill dianggap mata dan ikut berkedip.
const gerak = (nama: string, isi: string) => `<g fill="none" class="gerak-${nama}">${isi}</g>`;
const koin = gerak('koin', `<circle cx="100" cy="44" r="19" fill="${KUNING_GELAP}"/><circle cx="100" cy="42" r="18" fill="${KUNING}"/><circle cx="100" cy="42" r="10" fill="none" stroke="${KREM}" stroke-width="4"/>`);

export const MEREK = {
  gopay: { nama: 'GoPay', bentuk: 'dompet', warna: '#13B0DC', gelap: '#0A86AB', huruf: 34, hiasan: koin },
  dana: {
    nama: 'DANA', bentuk: 'dompet', warna: '#2B8FEC', gelap: '#1767B4', huruf: 35,
    hiasan: gerak('ombak', `<path d="M42 58 Q57 20 80 40 T118 38 T158 58 Z" fill="#8CC8FF"/><path d="M62 60 Q78 38 98 50 T140 60 Z" fill="${KREM}"/>`),
  },
  shopeepay: {
    nama: 'ShopeePay', bentuk: 'tas', warna: '#F2603A', gelap: '#C43F1E', huruf: 23,
    hiasan: gerak('ayun', '<path d="M68 70 V52 a32 32 0 0 1 64 0 V70" fill="none" stroke="#C43F1E" stroke-width="11" stroke-linecap="round"/>'),
  },
  ovo: {
    nama: 'OVO', bentuk: 'bulat', warna: '#7448B8', gelap: '#4C2A86', huruf: 37,
    hiasan: gerak('putar', `<circle cx="100" cy="32" r="17" fill="none" stroke="#B79AE6" stroke-width="10"/><circle cx="100" cy="15" r="7" fill="${KUNING}"/>`),
  },
  linkaja: {
    nama: 'LinkAja', bentuk: 'dompet', warna: '#E5383B', gelap: '#AC1F25', huruf: 29,
    hiasan: gerak('ayun', `<rect x="58" y="26" width="50" height="28" rx="14" fill="none" stroke="#AC1F25" stroke-width="9"/><rect x="92" y="26" width="50" height="28" rx="14" fill="none" stroke="${KUNING}" stroke-width="9"/>`),
  },
  bank: {
    nama: 'Bank', bentuk: 'gedung', warna: '#2E9E7E', gelap: '#0E735A', huruf: 34,
    dibalik: true, hiasan: `<g fill="none" transform="translate(0 -36)">${koin}</g>`,
  },
  dbs: {
    nama: 'DBS', bentuk: 'gedung', warna: '#E23B3B', gelap: '#3A3A40', huruf: 36,
    hiasan: gerak('kilau', `<path d="M100 36 Q104 56 124 60 Q104 64 100 84 Q96 64 76 60 Q96 56 100 36 Z" fill="${KREM}"/>`),
  },
  bca: {
    nama: 'BCA', bentuk: 'gedung', warna: '#2A78C8', gelap: '#0B4F92', huruf: 36,
    hiasan: gerak('putar', [0, 72, 144, 216, 288].map((r) => `<ellipse cx="100" cy="50" rx="7" ry="11" fill="${KREM}" transform="rotate(${r} 100 62)"/>`).join('') + `<circle cx="100" cy="62" r="5" fill="${KUNING}"/>`),
  },
  jago: {
    nama: 'Jago', bentuk: 'gedung', warna: '#F9A826', gelap: '#CC7A0A', huruf: 35, dibalik: true,
    hiasan: gerak('ayun', '<path d="M62 48 Q50 8 74 12 Q82 -18 102 2 Q124 -14 126 14 Q150 14 138 48 Z" fill="#F0694C"/>'),
  },
  mandiri: {
    nama: 'Mandiri', bentuk: 'gedung', warna: '#2A5C9E', gelap: '#123A70', huruf: 28,
    hiasan: gerak('ombak', `<path d="M58 72 Q72 46 92 60 T126 56 T146 66 Q132 82 112 70 T72 78 Z" fill="${KUNING}"/>`),
  },
} satisfies Record<string, Merek>;
export type IkonMerek = keyof typeof MEREK;

const titik = (y: number) => `<g fill="${KREM}">${[58, 79, 100, 121, 142].map((x) => `<circle cx="${x}" cy="${y}" r="3"/>`).join('')}</g>`;
const kaki = (gelap: string) => `<rect x="50" y="164" width="30" height="25" rx="10" fill="${gelap}"/><rect x="120" y="164" width="30" height="25" rx="10" fill="${gelap}"/>`;
const lubang = '<rect x="80" y="70" width="40" height="7" rx="3.5" fill="#1D3A31" fill-opacity=".55"/>';

const BADAN: Record<Merek['bentuk'], (m: Merek) => string> = {
  dompet: ({ warna, gelap, hiasan }) => `${hiasan}${kaki(gelap)}<rect x="18" y="58" width="164" height="122" rx="38" fill="${gelap}"/><rect x="18" y="58" width="164" height="108" rx="38" fill="${warna}"/>${lubang}${titik(172)}`,
  tas: ({ warna, gelap, hiasan }) => `${hiasan}${kaki(gelap)}<path d="M40 60 H160 Q168 60 170 68 L184 160 Q186 180 166 180 H34 Q14 180 16 160 L30 68 Q32 60 40 60 Z" fill="${gelap}"/><path d="M40 60 H160 Q168 60 170 68 L182 148 Q184 166 164 166 H36 Q16 166 18 148 L30 68 Q32 60 40 60 Z" fill="${warna}"/>${lubang}${titik(172)}`,
  bulat: ({ warna, gelap, hiasan }) => `${hiasan}${kaki(gelap)}<ellipse cx="100" cy="118" rx="84" ry="64" fill="${gelap}"/><ellipse cx="100" cy="111" rx="84" ry="59" fill="${warna}"/>${lubang}${titik(174)}`,
  gedung: ({ warna, gelap, hiasan, dibalik }) => {
    const atap = `<path d="M92 24 Q100 18 108 24 L186 78 Q194 92 178 92 H22 Q6 92 14 78 Z" fill="${gelap}"/>`;
    const badan = `<rect x="28" y="86" width="144" height="88" fill="${warna}"/><rect x="28" y="86" width="144" height="7" fill="#1D3A31" fill-opacity=".18"/><rect x="12" y="168" width="176" height="21" rx="9" fill="${gelap}"/>${titik(178)}`;
    // `dibalik`: koin dan jengger muncul dari balik atap; lambang lain menempel di depannya.
    return dibalik ? `${hiasan}${atap}<rect x="80" y="50" width="40" height="7" rx="3.5" fill="${KREM}"/>${badan}` : `${atap}${hiasan}${badan}`;
  },
};

export function gambarMerek(ikon: IkonMerek, senang?: boolean) {
  const m: Merek = MEREK[ikon];
  const gedung = m.bentuk === 'gedung';
  const y = gedung ? 108 : 95;
  const mata = (x: number) => senang
    ? `<path d="M${x - 10} ${y + 4} Q${x} ${y - 11} ${x + 10} ${y + 4}" fill="none" stroke="#FFFFFF" stroke-width="5" stroke-linecap="round"/>`
    : `<g><circle cx="${x}" cy="${y}" r="10.500" fill="#FFFFFF"/><circle cx="${x}" cy="${y + 1}" r="6.500" fill="${TINTA}"/><circle cx="${x - 2}" cy="${y - 2}" r="2.200" fill="#FFFFFF"/></g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" role="img" aria-label="Celengan ${m.nama}">${BADAN[m.bentuk](m)}`
    + `${mata(66)}${mata(134)}<path d="M91 ${y + 1} Q100 ${y + 10} 109 ${y + 1}" fill="none" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round"/>`
    + `<ellipse cx="45" cy="${y + 8}" rx="7" ry="5" fill="#FFB3A0"/><ellipse cx="155" cy="${y + 8}" rx="7" ry="5" fill="#FFB3A0"/>`
    + `<rect x="33" y="${y + 17}" width="134" height="${gedung ? 39 : 43}" rx="19" fill="${KREM}"/>`
    + `<text x="100" y="${y + (gedung ? 37 : 39) + m.huruf * 0.35}" text-anchor="middle" font-size="${m.huruf}" font-weight="800" letter-spacing="-.5" fill="${m.gelap}">${m.nama}</text></svg>`;
}
