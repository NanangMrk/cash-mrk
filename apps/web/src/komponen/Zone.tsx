import type { ReactNode } from 'react';
import { TombolKembali } from './TombolKembali.tsx';

/** Pola batik kawung tipis di belakang isi. */
export const Kawung = ({ warna = '#0E735A' }: { warna?: string }) => (
  <svg width="100%" height="100%" aria-hidden className="absolute inset-0 opacity-6">
    <defs>
      <pattern id="kawung" width="64" height="64" patternUnits="userSpaceOnUse">
        <g fill={warna}>
          {[45, 135, 225, 315].map((r) => (
            <ellipse key={r} cx="32" cy="15.36" rx="8.32" ry="13.44" transform={`rotate(${r} 32 32)`} />
          ))}
          <circle cx="32" cy="32" r="2.56" />
        </g>
      </pattern>
    </defs>
    <rect width="100%" height="100%" fill="url(#kawung)" />
  </svg>
);

/** Area atas berpola kawung. `tinggi` tidak termasuk status bar HP; tanpa itu, setinggi isinya. */
export function Zone({ tinggi, children }: { tinggi?: number; children: ReactNode }) {
  return (
    <div
      className="relative flex-none overflow-hidden rounded-b-[40px] bg-zone pt-(--atas)"
      style={{ height: tinggi && `calc(${tinggi}px + var(--atas))` }}
    >
      <Kawung />
      <div className="relative mx-auto h-full max-w-[480px]">{children}</div>
    </div>
  );
}

/** Zone untuk layar tanpa celengan: tombol kembali, satu pertanyaan, dan keterangan. */
export const ZoneJudul = ({ judul, onKembali, children }: { judul: string; onKembali?: () => void; children?: ReactNode }) => (
  <Zone>
    <div className="flex h-[56px] items-center px-[16px]">{onKembali && <TombolKembali onClick={onKembali} />}</div>
    <div className="px-[16px] pb-[28px]">
      <h1 className="text-[34px] leading-[42px] font-extrabold tracking-[-0.03em] break-words">{judul}</h1>
      {children && <div className="mt-[4px] text-[14px] leading-[20px] break-words text-muted">{children}</div>}
    </div>
  </Zone>
);
