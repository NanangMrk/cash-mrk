import { Ikon } from './Ikon.tsx';

/** Hanya tampil di catatan yang punya foto nota. */
export const TombolNota = ({ notaId, onLihat }: { notaId?: string | null; onLihat?: (id: string) => void }) => notaId && onLihat && (
  <button type="button" onClick={() => onLihat(notaId)} className="flex h-[48px] flex-none items-center justify-center gap-[8px] text-[16px] font-bold text-primary"><Ikon nama="foto" />Lihat foto nota</button>
);
