import { useSyncExternalStore } from 'react';

const batas = (px: number) => {
  const media = matchMedia(`(min-width: ${px}px)`);
  return {
    dengar: (f: () => void) => {
      media.addEventListener('change', f);
      return () => media.removeEventListener('change', f);
    },
    cocok: () => media.matches,
  };
};
const BATAS = { 360: batas(360), 768: batas(768), 1024: batas(1024), 1200: batas(1200) };

/** 360: HP sempit. 768: menu di samping, mencatat lewat dialog. 1024: transaksi berbentuk tabel. 1200: rincian di samping tabel. */
export const useMinLebar = (px: keyof typeof BATAS) => useSyncExternalStore(BATAS[px].dengar, BATAS[px].cocok);
