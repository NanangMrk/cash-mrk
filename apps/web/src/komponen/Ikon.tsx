const JALUR = {
  foto: 'M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2M8 9h8M8 12h8M8 15h5',
  tambah: 'M12 5v14M5 12h14',
  centang: 'M5 12.5l4.5 4.5L19 7.5',
  panah: 'M9 6l6 6-6 6',
  cari: 'M17.5 11a6.5 6.5 0 1 1-13 0a6.5 6.5 0 0 1 13 0M16 16l4.5 4.5',
  tutup: 'M6 6l12 12M18 6L6 18',
  beranda: 'M4 11 12 4l8 7v9h-5v-6H9v6H4z',
  transaksi: 'M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01',
  laporan: 'M5 20v-7M12 20V4M19 20v-11',
  admin: 'M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z',
  galeri: 'M7 4h10a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3zM4 16l5-5 5 5 2-2 4 4',
  lampu: 'M13 3 5 14h6l-1 7 8-11h-6z',
  akun: 'M16 8a4 4 0 1 1-8 0a4 4 0 0 1 8 0M4 21c0-4 3.600-6 8-6s8 2 8 6',
};

/** Ikon garis dari mockup. */
export const Ikon = ({ nama, ukuran = 24, tebal = 2 }: { nama: keyof typeof JALUR; ukuran?: number; tebal?: number }) => (
  <svg width={ukuran} height={ukuran} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={tebal} strokeLinecap="round" strokeLinejoin="round" aria-hidden className="flex-none">
    <path d={JALUR[nama]} />
  </svg>
);
