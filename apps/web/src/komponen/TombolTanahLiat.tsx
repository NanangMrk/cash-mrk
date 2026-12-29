import type { ComponentProps } from 'react';

/** `kedua`: tombol putih di samping tombol utama, selebar `lebar` px. `rendah`: 56 px, untuk panel laptop. */
export const TombolTanahLiat = ({ kedua, lebar, rendah, ...p }: ComponentProps<'button'> & { kedua?: boolean; lebar?: number; rendah?: boolean }) => (
  <button
    {...p}
    style={lebar ? { flex: `0 0 ${lebar}px` } : undefined}
    className={`flex ${rendah ? 'h-[56px]' : 'h-[60px]'} flex-1 items-center justify-center gap-[10px] rounded-[30px] pb-[4px] text-[16px] font-bold ${kedua
      ? 'bg-surface text-primary-dark shadow-[inset_0_-5px_0_var(--second-edge),0_0_0_1.5px_var(--second-edge)]'
      : 'bg-primary text-white shadow-[inset_0_-5px_0_var(--primary-dark)] disabled:bg-[#D6DFD9] disabled:pb-0 disabled:text-[#4F5E57] disabled:shadow-none'}`}
  />
);
