import { useState, type ReactNode } from 'react';
import { pesanGalat, SesiBerakhir } from '../api.ts';
import { Peringatan } from './Formulir.tsx';

type Isi = {
  judul: string; tombol?: string; bahaya?: boolean; mati?: boolean; onSetuju?: () => Promise<unknown>; onTutup: () => void; children?: ReactNode;
};

/** Lembar bawah di HP, dialog di tengah pada layar lebar. Dibuka saat dipasang; Esc menutupnya. Tanpa `tombol`, isinya yang dipilih. */
export const Lembar = (p: Isi) => (
  <dialog
    ref={(d) => { if (d && !d.open) d.showModal(); }} onClose={p.onTutup} aria-label={p.judul}
    className="lembar mx-auto mt-auto mb-0 max-h-[calc(100dvh-16px)] w-full max-w-[480px] rounded-t-[40px] bg-bg text-ink backdrop:bg-ink/50 md:my-auto md:rounded-[40px]"
  >
    <Formulir {...p} />
  </dialog>
);

/** Isi yang sama di panel kanan laptop, tanpa menutupi halaman. */
export const Panel = (p: Isi) => (
  <aside aria-label={p.judul} className="muncul sticky top-[28px] max-h-[calc(100dvh-56px)] w-[400px] flex-none overflow-y-auto rounded-[28px] border-[1.5px] border-line bg-bg">
    <Formulir {...p} />
  </aside>
);

function Formulir({ judul, tombol, bahaya, mati, onSetuju, onTutup, children }: Isi) {
  const [sibuk, setSibuk] = useState(false);
  const [pesan, setPesan] = useState('');

  async function setuju() {
    setSibuk(true);
    setPesan('');
    try {
      await onSetuju?.();
    } catch (e) {
      if (!(e instanceof SesiBerakhir)) setPesan(pesanGalat(e));
      setSibuk(false);
    }
  }

  return (
    <form
      noValidate className="flex flex-col gap-[12px] px-[16px] pt-[28px]"
      onSubmit={(e) => { e.preventDefault(); if (!sibuk && !mati) void setuju(); }}
    >
      <h2 className="text-[20px] leading-[28px] font-bold break-words">{judul}</h2>
      {children}
      {pesan && <Peringatan>{pesan}</Peringatan>}
      <div className="sticky bottom-0 -mx-[16px] flex gap-[12px] bg-bg px-[16px] pt-[4px] pb-[calc(16px+var(--bawah))]">
        <button type="button" onClick={onTutup} className="h-[60px] flex-1 rounded-[30px] bg-zone pb-[4px] text-[16px] font-bold text-primary shadow-[inset_0_-5px_0_var(--second-edge)]">{tombol ? 'Batal' : 'Tutup'}</button>
        {tombol && <button
          type="submit" disabled={sibuk || mati}
          className={`h-[60px] flex-1 rounded-[30px] text-[16px] font-bold disabled:opacity-60 ${bahaya
            ? 'border-2 border-danger text-danger'
            : 'bg-primary pb-[4px] text-white shadow-[inset_0_-5px_0_var(--primary-dark)]'}`}
        >
          {sibuk ? 'Sebentar…' : tombol}
        </button>}
      </div>
    </form>
  );
}
