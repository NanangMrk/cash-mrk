import { useState, type ComponentProps, type ReactNode } from 'react';
import { Celengan } from './Celengan.tsx';
import { TombolTanahLiat } from './TombolTanahLiat.tsx';

/** Layar alur: zone di atas, isian di tengah, tombol utama menempel di bawah (naik di atas keyboard). */
export function LayarFormulir({ zone, tombol, mati, onKirim, children }: {
  zone: ReactNode; tombol: string; mati?: boolean; onKirim: () => void; children: ReactNode;
}) {
  return (
    <form
      noValidate
      className="flex min-h-dvh flex-col"
      onSubmit={(e) => { e.preventDefault(); if (!mati) onKirim(); }}
    >
      {zone}
      <div className="mx-auto flex w-full max-w-[480px] flex-1 flex-col gap-[8px] px-[16px] pt-[24px]">{children}</div>
      <div className="sticky bottom-0 mx-auto flex w-full max-w-[480px] flex-none bg-bg px-[16px] pt-[12px] pb-[calc(12px+var(--bawah))]">
        <TombolTanahLiat type="submit" disabled={mati}>{tombol}</TombolTanahLiat>
      </div>
    </form>
  );
}

export const Label = (p: ComponentProps<'label'>) => (
  <label {...p} className={`text-[14px] leading-[20px] font-bold ${p.className ?? ''}`} />
);

export const Isian = (p: ComponentProps<'input'>) => (
  <input
    autoCapitalize="none"
    autoCorrect="off"
    spellCheck={false}
    {...p}
    className={`h-[60px] w-full rounded-[30px] border-2 border-field bg-surface px-[20px] text-[16px] font-semibold ${p.className ?? ''}`}
  />
);

export function IsianSandi(p: ComponentProps<'input'>) {
  const [lihat, setLihat] = useState(false);
  return (
    <div className="relative">
      <Isian {...p} type={lihat ? 'text' : 'password'} className="pr-[92px]" />
      <button
        type="button" onClick={() => setLihat(!lihat)}
        className="absolute top-[6px] right-[8px] h-[48px] px-[14px] text-[14px] font-bold text-primary"
      >
        {lihat ? 'Tutup' : 'Lihat'}
      </button>
    </div>
  );
}

/** Supaya pesan tidak tersembunyi di balik tombol saat keyboard terbuka. */
const gulirKe = (el: HTMLElement | null) => el?.scrollIntoView({ block: 'nearest' });

export const Peringatan = ({ children }: { children: ReactNode }) => (
  <div ref={gulirKe} role="alert" className="flex items-center gap-[12px] rounded-[24px] bg-warn-bg px-[14px] py-[10px] text-warn-text">
    <Celengan hewan="ayam" ukuran={48} />
    <p className="text-[14px] leading-[20px] font-semibold">{children}</p>
  </div>
);
