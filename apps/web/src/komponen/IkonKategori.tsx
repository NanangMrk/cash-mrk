const berkas = import.meta.glob<string>('../../../../design/ikon/*.svg', { query: '?raw', import: 'default', eager: true });

export const NAMA_IKON = [
  'makan', 'belanja-dapur', 'belanja-campur', 'transport', 'listrik-air', 'internet-pulsa', 'rumah',
  'kesehatan', 'pendidikan', 'hiburan', 'sosial', 'lain-lain', 'gaji',
] as const;
export type NamaIkon = (typeof NAMA_IKON)[number];

/** Tanpa `kotak`: ikon 44 px polos. Dengan `kotak`: 48 px dengan latar hijau muda. */
export function IkonKategori({ nama, kotak, ukuran }: { nama: NamaIkon; kotak?: boolean; ukuran?: number }) {
  const svg = berkas[`../../../../design/ikon/${nama}.svg`];
  return (
    <span
      aria-hidden style={ukuran ? { width: ukuran, height: ukuran } : undefined}
      className={`block flex-none [&>svg]:block [&>svg]:size-full ${kotak ? 'size-[48px] overflow-hidden rounded-[16px] bg-zone' : 'size-[44px] [&>svg]:overflow-visible'}`}
      dangerouslySetInnerHTML={{ __html: kotak ? svg.replace('viewBox="0 0 40 40"', 'viewBox="-6 -6 52 52"') : svg }}
    />
  );
}
