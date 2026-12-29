import { Celengan } from './Celengan.tsx';

/** Ayam di atas rak, di samping angka utama. */
export const Rak = ({ senang, ukuran, lebar }: { senang?: boolean; ukuran: number; lebar: number }) => (
  <div aria-hidden style={{ width: lebar }}>
    <div className="relative z-1 flex justify-center" style={{ marginBottom: -Math.round(ukuran / 15) }}><Celengan hewan="ayam" ukuran={ukuran} senang={senang} /></div>
    <div className="h-[14px] rounded-[7px] bg-wood shadow-[inset_0_-5px_0_var(--wood-dark)]" />
  </div>
);
