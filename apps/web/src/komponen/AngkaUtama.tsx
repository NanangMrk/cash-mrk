import { useEffect, useRef, useState } from 'react';
import { rupiah } from '../catatan.ts';

const ukuranHuruf = (panjang: number, besar?: boolean) =>
  besar ? `calc(clamp(42px, 5.4vw, 68px) * ${panjang > 11 ? 0.76 : 1})` : panjang > 12 ? 34 : 46;

/** Angka terbesar di layar. Mengecil kalau panjang, supaya tidak keluar dari layar. `besar`: panel laptop. */
export const TeksAngka = ({ children, warna, besar }: { children: string; warna?: string; besar?: boolean }) => (
  <div
    className={`${besar ? 'leading-[1.15]' : 'leading-[56px]'} font-extrabold tracking-[-0.035em] whitespace-nowrap ${warna ?? ''}`}
    style={{ fontSize: ukuranHuruf(children.replace(/^[−+]/, '').length, besar) }}
  >
    {children}
  </div>
);

/** Berhitung ke nilai baru dalam 600 ms. */
export function AngkaUtama({ nilai, besar }: { nilai: number; besar?: boolean }) {
  const [tampil, setTampil] = useState(nilai);
  const kini = useRef(nilai);
  useEffect(() => {
    const dari = kini.current;
    const ubah = (n: number) => { kini.current = n; setTampil(n); };
    if (dari === nilai) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return ubah(nilai);
    const awal = performance.now();
    let bingkai = requestAnimationFrame(function maju(t) {
      const p = Math.min(1, Math.max(0, (t - awal) / 600));
      ubah(Math.round(dari + (nilai - dari) * (1 - (1 - p) ** 3)));
      if (p < 1) bingkai = requestAnimationFrame(maju);
    });
    return () => cancelAnimationFrame(bingkai);
  }, [nilai]);
  return (
    <>
      <div aria-hidden><TeksAngka besar={besar}>{rupiah(tampil)}</TeksAngka></div>
      <span className="sr-only">{rupiah(nilai)}</span>
    </>
  );
}
