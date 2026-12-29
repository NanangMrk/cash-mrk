import { uraikan, type Data, type Transaksi } from '../catatan.ts';
import { Celengan } from './Celengan.tsx';
import { IkonKategori } from './IkonKategori.tsx';

/** Ikon kategori. Pindah dan penyesuaian saldo tidak punya kategori, jadi memakai celengan dompetnya. */
export function GambarTransaksi({ t, data }: { t: Transaksi; data: Data }) {
  const u = uraikan(t, data);
  return u.kategori
    ? <IkonKategori nama={u.kategori.ikon} kotak />
    : <span aria-hidden className="flex size-[48px] flex-none items-center justify-center rounded-[16px] bg-zone">{u.hewan && <Celengan hewan={u.hewan} ukuran={38} />}</span>;
}

export const LabelAntrean = ({ t }: { t: Transaksi }) => t.belumTerkirim && (
  <span className="inline-block rounded-[10px] bg-warn-bg px-[8px] text-[14px] leading-[20px] font-semibold text-warn-text">{t.ditolak ? 'Perlu diperbaiki' : 'Belum terkirim'}</span>
);

/** `ringkas`: untuk Beranda, menyebut kategori dan dompet. Selain itu dompet dan pencatat. `longgar`: Beranda laptop. */
export function BarisTransaksi({ t, data, ringkas, longgar, onClick }: { t: Transaksi; data: Data; ringkas?: boolean; longgar?: boolean; onClick: () => void }) {
  const u = uraikan(t, data);
  const keterangan = ringkas ? [t.catatan && u.jenis, u.dompet] : [u.dompet, t.oleh, t.notaId && 'dari nota'];
  return (
    <button type="button" onClick={onClick} className={`flex w-full items-center gap-[12px] text-left ${longgar ? 'min-h-[74px]' : ringkas ? 'min-h-[62px]' : 'min-h-[66px]'}`}>
      <GambarTransaksi t={t} data={data} />
      <span className="min-w-0 flex-1">
        <span className="block text-[16px] leading-[22px] font-bold break-words">{u.judul}</span>
        <span className="block text-[14px] leading-[20px] break-words text-muted">{keterangan.filter(Boolean).join(' · ')}</span>
      </span>
      <span className="flex flex-col items-end gap-[2px] whitespace-nowrap">
        <span className={`text-[16px] font-bold ${ringkas ? 'leading-normal' : 'leading-[22px]'} ${t.jenis === 'masuk' ? 'text-primary' : ''}`}>{u.nominal}</span>
        <LabelAntrean t={t} />
      </span>
    </button>
  );
}
