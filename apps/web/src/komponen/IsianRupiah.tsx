import { useLayoutEffect, useRef, type ComponentProps } from 'react';
import { bacaKetikan, NOMINAL_DIGIT, posisiKursor, ribuan } from '../catatan.ts';
import { Isian } from './Formulir.tsx';

/** Nominal yang diketik. Titik ribuan muncul sendiri, dan kursor tetap di angka yang sedang diubah. */
export function IsianRupiah({ nilai, onUbah, ...p }: Omit<ComponentProps<typeof Isian>, 'value' | 'onChange'> & { nilai: string; onUbah: (x: string) => void }) {
  const kotak = useRef<HTMLInputElement>(null);
  const kanan = useRef<number>(undefined);
  const teks = nilai && `Rp${ribuan(nilai)}`;
  useLayoutEffect(() => {
    if (kanan.current === undefined || !kotak.current) return;
    const i = posisiKursor(teks, kanan.current);
    kanan.current = undefined;
    kotak.current.setSelectionRange(i, i);
  });
  return (
    <Isian
      {...p} ref={kotak} inputMode="numeric" autoComplete="off" value={teks} placeholder="Rp0"
      onChange={(e) => {
        const { value, selectionStart } = e.target;
        kanan.current = value.slice(selectionStart ?? value.length).replace(/\D/g, '').length;
        onUbah(bacaKetikan(value).slice(0, NOMINAL_DIGIT));
      }}
    />
  );
}
