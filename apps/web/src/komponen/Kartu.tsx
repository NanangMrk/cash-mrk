import type { ReactNode } from 'react';

export const Kartu = ({ children }: { children: ReactNode }) => (
  <div className="divide-y-[1.5px] divide-line overflow-hidden rounded-[24px] border-[1.5px] border-line bg-surface">{children}</div>
);

/** Baris menu yang membuka layar atau lembar lain. Tanpa `onClick` hanya menampilkan. */
export const BarisMenu = ({ judul, keterangan, gambar, onClick }: { judul: string; keterangan?: string; gambar?: ReactNode; onClick?: () => void }) => (
  <button type="button" disabled={!onClick} onClick={onClick} className="flex min-h-[60px] w-full items-center gap-[12px] px-[16px] py-[10px] text-left -outline-offset-2">
    {gambar && <span aria-hidden>{gambar}</span>}
    <span className="min-w-0 flex-1">
      <span className="block text-[16px] leading-[22px] font-bold break-words">{judul}</span>
      {keterangan && <span className="block text-[14px] leading-[20px] break-words whitespace-pre-line text-muted">{keterangan}</span>}
    </span>
    {onClick && <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="flex-none text-muted">
      <path d="M9 5l7 7-7 7" />
    </svg>}
  </button>
);
