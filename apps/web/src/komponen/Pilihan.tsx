import type { ReactNode } from 'react';

/** Pilihan berjajar dalam satu kotak putih. */
export const Segmen = <T extends string>({ pilihan, nilai, onPilih, besar }: {
  pilihan: [T, string][]; nilai: T; onPilih: (n: T) => void; besar?: boolean;
}) => (
  <div className="grid gap-[4px] rounded-[28px] bg-surface p-[4px]" style={{ gridTemplateColumns: `repeat(${pilihan.length}, minmax(0, 1fr))` }}>
    {pilihan.map(([n, label]) => (
      <button
        key={n} type="button" aria-pressed={n === nilai} onClick={() => onPilih(n)}
        className={`font-bold ${besar ? 'h-[48px] rounded-[24px] text-[16px]' : 'h-[44px] rounded-[22px] text-[14px]'} ${n === nilai ? 'bg-primary text-white' : 'text-muted'}`}
      >
        {label}
      </button>
    ))}
  </div>
);

export const Kisi = ({ rapat, children }: { rapat?: boolean; children: ReactNode }) => (
  <div className={rapat ? '@container' : ''}>
    <div className={`grid grid-cols-[repeat(3,minmax(0,1fr))] ${rapat ? 'gap-[8px] @[420px]:grid-cols-[repeat(4,minmax(0,1fr))]' : 'gap-[12px]'}`}>{children}</div>
  </div>
);

/** Kartu bergambar untuk memilih kategori atau dompet. */
export const KartuPilih = ({ gambar, nama, terpilih, rapat, onClick }: { gambar: ReactNode; nama: string; terpilih: boolean; rapat?: boolean; onClick: () => void }) => (
  <button
    type="button" aria-pressed={terpilih} onClick={onClick}
    className={`flex ${rapat ? 'min-h-[84px] pt-[6px]' : 'min-h-[104px] pt-[10px]'} flex-col items-center gap-[4px] rounded-[24px] border-2 px-[2px] pb-[4px] text-[14px] leading-[17px] font-bold ${terpilih ? 'border-primary bg-zone' : 'border-line bg-surface'}`}
  >
    <span aria-hidden className={terpilih ? 'hop-kecil' : ''}>{gambar}</span>
    <span className="flex max-w-full flex-1 items-center break-words">{nama}</span>
  </button>
);

/** Pilihan bergambar yang digeser mendatar. */
export const ChipGambar = ({ gambar, nama, terpilih, onClick }: { gambar?: ReactNode; nama: string; terpilih?: boolean; onClick: () => void }) => (
  <button
    type="button" aria-pressed={terpilih} onClick={onClick}
    className={`flex h-[56px] flex-none items-center gap-[8px] rounded-[28px] border-2 pr-[16px] ${gambar ? 'pl-[10px]' : 'pl-[16px]'} text-[14px] font-bold whitespace-nowrap ${terpilih ? 'border-primary bg-zone' : 'border-line bg-surface'}`}
  >
    {gambar && <span aria-hidden className="flex-none">{gambar}</span>}{nama}
  </button>
);
export const BarisChip = ({ children }: { children: ReactNode }) => (
  <div className="-mx-[16px] flex gap-[8px] overflow-x-auto px-[16px] py-[2px] [scrollbar-width:none] md:[scrollbar-width:thin]">{children}</div>
);

export const gayaChip = 'relative flex h-[56px] flex-1 items-center justify-center gap-[6px] rounded-[28px] border-[1.5px] border-line bg-surface text-[14px] font-bold';
