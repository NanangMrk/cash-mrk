import { useState } from 'react';
import { teksSinkron, type Sinkron } from '../antrean.ts';
import { bertanda, jamSinkron, rupiah, salam, totalPeriode, type Data, type Dompet } from '../catatan.ts';
import { AngkaUtama } from '../komponen/AngkaUtama.tsx';
import { BarisTransaksi } from '../komponen/BarisTransaksi.tsx';
import { Celengan } from '../komponen/Celengan.tsx';
import { Ikon } from '../komponen/Ikon.tsx';
import { IkonKategori, type NamaIkon } from '../komponen/IkonKategori.tsx';
import { Kepala, LayarUtama } from '../komponen/LayarUtama.tsx';
import { TombolTanahLiat } from '../komponen/TombolTanahLiat.tsx';
import { Kawung, Zone } from '../komponen/Zone.tsx';
import { useMinLebar } from '../lebar.ts';

/** Rak berisi celengan yang bisa diketuk. Lebih dari tiga: digeser. */
function RakDompet({ dompet, pilih, ukuran, onPilih }: { dompet: Dompet[]; pilih?: string; ukuran: number; onPilih: (id?: string) => void }) {
  const n = dompet.length;
  const kolom = { gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` };
  return (
    <div className={n > 3 ? '-mx-[16px] -mt-[24px] overflow-x-auto px-[16px] pt-[24px] [scrollbar-width:none] md:[scrollbar-width:thin]' : ''}>
      <div style={{ width: n > 3 ? `calc((100% + 8px) * ${n} / 3 - 8px)` : undefined }}>
        <div className="relative grid gap-[8px]" style={kolom}>
          {dompet.map((d, i) => (
            <button
              key={d.id} type="button" aria-pressed={d.id === pilih} aria-label={`Lihat isi ${d.nama}`}
              onClick={() => onPilih(d.id === pilih ? undefined : d.id)} className="flex justify-center"
            >
              <span className={`block ${d.id === pilih ? 'hop' : ''}`} style={{ marginBottom: -Math.round(ukuran / 25) }}><Celengan hewan={d.hewan} ukuran={ukuran} jeda={i * 0.8} /></span>
            </button>
          ))}
        </div>
        <div aria-hidden className="relative h-[14px] rounded-[7px] bg-wood shadow-[inset_0_-5px_0_var(--wood-dark)]" />
        <div className="mt-[8px] grid gap-[8px]" style={kolom}>
          {dompet.map((d) => (
            <div key={d.id} className={`min-w-0 rounded-[16px] py-[6px] text-center text-[14px] leading-[20px] ${d.id === pilih ? 'bg-surface' : ''}`}>
              <div className="truncate font-semibold text-muted">{d.nama}</div>
              <div className="font-extrabold whitespace-nowrap">{rupiah(d.saldo)}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export const TandaSinkron = ({ sinkron }: { sinkron: Sinkron }) => {
  const teks = teksSinkron(sinkron);
  const beres = teks === 'Tersinkron';
  return (
    <span role="status" className={`flex items-center gap-[6px] text-[14px] font-bold ${beres ? 'text-primary' : 'text-muted'}`}>
      {beres && <Ikon nama="centang" ukuran={18} tebal={2.8} />}{teks}
    </span>
  );
};

/** Nota yang perlu diperiksa dan transaksi berulang yang menunggu konfirmasi. */
export type Pemberitahuan = { judul: string; keterangan: string; ikon: NamaIkon; tombol?: string; onClick?: () => void };

const KartuPemberitahuan = ({ p }: { p: Pemberitahuan }) => (
  <button type="button" onClick={p.onClick} className="muncul flex min-h-[64px] items-center gap-[12px] rounded-[24px] bg-warn-bg py-[8px] pr-[14px] pl-[8px] text-left text-warn-text">
    <IkonKategori nama={p.ikon} kotak />
    <span className="flex-1 text-[14px] leading-[20px]">
      <span className="block text-[16px] leading-[22px] font-bold">{p.judul}</span>
      {p.keterangan}
    </span>
    <span className="text-[14px] font-bold">{p.tombol ?? 'Catat'}</span>
    <Ikon nama="panah" ukuran={20} />
  </button>
);

const Arus = ({ data }: { data: Data }) => {
  const total = totalPeriode(data);
  return (
    <>
      <span className="text-primary">Masuk {bertanda(total.masuk)}</span>
      <span>Keluar {bertanda(-total.keluar)}</span>
    </>
  );
};

const KOSONG = 'Belum ada catatan. Mulai dari belanja terakhir.';

export function LayarBeranda({ data, sinkron, sapa = salam(), pilihAwal, pemberitahuan = [], onFoto, onKetik, onBuka }: {
  data: Data; sinkron: Sinkron; sapa?: string; pilihAwal?: string;
  pemberitahuan?: Pemberitahuan[];
  onFoto: () => void; onKetik: () => void; onBuka: (rute: string) => void;
}) {
  const [pilih, setPilih] = useState(pilihAwal);
  const lebar = useMinLebar(768);
  const dompet = data.dompet.filter((d) => !d.arsip || d.saldo);
  const terpilih = dompet.find((d) => d.id === pilih);
  const label = (terpilih ? `Isi ${terpilih.nama}` : 'Uang kita sisa')
    + (sinkron.status === 'Offline' && sinkron.waktu ? ` · sinkron terakhir ${jamSinkron(sinkron.waktu)}` : '');
  const angka = terpilih ? terpilih.saldo : data.dompet.reduce((n, d) => n + d.saldo, 0);
  const rak = (ukuran: number) => <RakDompet dompet={dompet} pilih={terpilih?.id} ukuran={ukuran} onPilih={setPilih} />;

  if (lebar) return (
    <main className="px-[32px] pt-[calc(28px+var(--atas))] pb-[28px]">
      <div className="mx-auto flex max-w-[720px] flex-col gap-[24px] lg:max-w-[1120px]">
        <section className="relative flex flex-wrap items-center justify-between gap-x-[40px] gap-y-[24px] rounded-[40px] bg-zone px-[36px] pt-[32px] pb-[24px]">
          <div className="absolute inset-0 overflow-hidden rounded-[40px]"><Kawung /></div>
          <div className="relative min-w-0 flex-[1_1_340px]">
            <h1 className="text-[16px] leading-[24px] font-bold text-muted">{label}</h1>
            <AngkaUtama besar nilai={angka} />
            <div className="mt-[8px] mb-[24px] flex flex-wrap gap-x-[24px] gap-y-[4px] text-[16px] leading-[24px] font-bold"><Arus data={data} /></div>
            <div className="flex flex-wrap gap-[12px]">
              <TombolTanahLiat type="button" rendah lebar={170} onClick={onFoto}><Ikon nama="foto" />Foto nota</TombolTanahLiat>
              <TombolTanahLiat type="button" rendah kedua lebar={130} title="Pintasan: N" aria-keyshortcuts="N" onClick={onKetik}><Ikon nama="tambah" ukuran={22} tebal={2.6} />Ketik</TombolTanahLiat>
            </div>
          </div>
          <div className="relative min-w-0 flex-[0_1_430px]">{rak(126)}</div>
        </section>
        <div className="flex flex-wrap items-start gap-[24px]">
          <section className="min-w-0 flex-[999_1_380px]">
            <h2 className="mb-[8px] text-[18px] leading-[26px] font-bold">Terakhir dicatat</h2>
            <div className="rounded-[28px] border-[1.5px] border-line bg-surface px-[20px] py-[4px]">
              {!data.transaksi.length && <p className="py-[20px] text-[16px] leading-[24px] text-muted">{KOSONG}</p>}
              {data.transaksi.slice(0, 4).map((t, i) => (
                <div key={t.id} className={i ? 'border-t border-line' : ''}>
                  <BarisTransaksi t={t} data={data} ringkas longgar onClick={() => onBuka(`transaksi/${t.id}`)} />
                </div>
              ))}
            </div>
          </section>
          <div className="flex min-w-0 flex-[1_1_340px] flex-col gap-[12px]">
            <h2 className="-mb-[4px] text-[18px] leading-[26px] font-bold">{pemberitahuan.length ? 'Segera' : 'Punya nota?'}</h2>
            {pemberitahuan.map((p) => <KartuPemberitahuan key={p.judul} p={p} />)}
            <button
              type="button" onClick={onFoto}
              className="flex min-h-[210px] flex-col items-center justify-center rounded-[28px] border-2 border-dashed border-[#7FAE9B] p-[20px]"
            >
              <Celengan hewan="ayam" ukuran={88} />
              <span className="mt-[8px] text-[16px] leading-[24px] font-bold">Seret foto nota ke sini</span>
              <span className="text-[14px] leading-[20px] text-muted">atau klik untuk memilih berkas</span>
            </button>
          </div>
        </div>
      </div>
    </main>
  );

  return (
    <LayarUtama tab="" onFoto={onFoto} onKetik={onKetik}>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <Zone tinggi={358}>
          <Kepala judul={`${sapa}, sekeluarga`}><TandaSinkron sinkron={sinkron} /></Kepala>
          <div className="px-[16px] pt-[4px]">
            <div className="text-[14px] leading-[20px] font-semibold text-muted">{label}</div>
            <AngkaUtama nilai={angka} />
            <div className="mb-[12px] flex gap-[16px] text-[14px] leading-[22px] font-bold whitespace-nowrap">
              <Arus data={data} />
            </div>
            {rak(112)}
          </div>
        </Zone>
        <div className="mx-auto flex max-w-[480px] flex-col gap-[12px] px-[16px] pt-[12px]">
          {pemberitahuan.map((p) => <KartuPemberitahuan key={p.judul} p={p} />)}
          <div className="muncul [animation-delay:.08s]">
            <h2 className="text-[16px] leading-[26px] font-bold">Terakhir dicatat</h2>
            {!data.transaksi.length && <p className="pt-[8px] text-[16px] leading-[24px] text-muted">{KOSONG}</p>}
            {data.transaksi.slice(0, pemberitahuan.length ? 2 : 3).map((t, i) => (
              <div key={t.id} className={i ? 'border-t border-line' : ''}>
                <BarisTransaksi t={t} data={data} ringkas onClick={() => onBuka(`transaksi/${t.id}`)} />
              </div>
            ))}
          </div>
        </div>
      </div>
    </LayarUtama>
  );
}
