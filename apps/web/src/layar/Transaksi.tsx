import { useState, type ReactNode } from 'react';
import { bertanda, hariIni, namaTanggal, perHari, tanggalLengkap, totalPeriode, uraikan, type Data, type Saring, type Transaksi } from '../catatan.ts';
import { AngkaUtama } from '../komponen/AngkaUtama.tsx';
import { BarisTransaksi } from '../komponen/BarisTransaksi.tsx';
import { Ikon } from '../komponen/Ikon.tsx';
import { Kartu } from '../komponen/Kartu.tsx';
import { Kepala, LayarUtama } from '../komponen/LayarUtama.tsx';
import { Segmen } from '../komponen/Pilihan.tsx';
import { TombolNota } from '../komponen/TombolNota.tsx';
import { TombolTanahLiat } from '../komponen/TombolTanahLiat.tsx';
import { Kawung, Zone, ZoneJudul } from '../komponen/Zone.tsx';
import { useMinLebar } from '../lebar.ts';
import { TabelTransaksi } from './TabelTransaksi.tsx';

/** `terpilih` dan `panel`: catatan yang sedang dibuka di samping tabel. */
export function LayarTransaksi({ data, kini = hariIni(), saringAwal = 'semua', terpilih, panel, onFoto, onKetik, onBuka }: {
  data: Data; kini?: string; saringAwal?: Saring; terpilih?: string; panel?: ReactNode; onFoto: () => void; onKetik: () => void; onBuka: (rute: string) => void;
}) {
  const [saring, setSaring] = useState<Saring>(saringAwal);
  const [cari, setCari] = useState<string>();
  const tabel = useMinLebar(1024);
  const total = totalPeriode(data);
  const hari = perHari(data, saring, cari ?? '');
  const tombolCari = (
    <button
      type="button" aria-label={cari === undefined ? 'Cari transaksi' : 'Tutup pencarian'} onClick={() => setCari(cari === undefined ? '' : undefined)}
      className="-mr-[4px] flex size-[48px] flex-none items-center justify-center rounded-[24px] bg-surface"
    >
      <Ikon nama={cari === undefined ? 'cari' : 'tutup'} />
    </button>
  );
  const label = `${saring === 'masuk' ? 'Masuk' : 'Keluar'} bulan ini`;
  const angka = saring === 'masuk' ? total.masuk : total.keluar;
  const segmen = <Segmen pilihan={[['semua', 'Semua'], ['keluar', 'Keluar'], ['masuk', 'Masuk']]} nilai={saring} onPilih={setSaring} />;
  const kosong = cari ? `Tidak ada yang cocok dengan "${cari}" dalam 90 hari terakhir.`
    : data.transaksi.length ? 'Belum ada catatan jenis ini.' : 'Belum ada catatan. Mulai dari belanja terakhir.';

  if (tabel) return (
    <main className="px-[32px] py-[28px]">
      <div className="mx-auto flex max-w-[1120px] items-start gap-[24px]">
        <div className="flex min-w-0 flex-1 flex-col gap-[24px]">
        <section className="relative flex flex-wrap items-end justify-between gap-x-[24px] gap-y-[12px] rounded-[40px] bg-zone px-[36px] py-[28px]">
          <div className="absolute inset-0 overflow-hidden rounded-[40px]"><Kawung /></div>
          <div className="relative min-w-0">
            <h1 className="text-[16px] leading-[24px] font-bold text-muted">{label}</h1>
            <AngkaUtama nilai={angka} />
          </div>
          <div className="relative flex flex-none gap-[12px]">
            <TombolTanahLiat type="button" rendah lebar={170} onClick={onFoto}><Ikon nama="foto" />Foto nota</TombolTanahLiat>
            <TombolTanahLiat type="button" rendah kedua lebar={130} title="Pintasan: N" aria-keyshortcuts="N" onClick={onKetik}><Ikon nama="tambah" ukuran={22} tebal={2.6} />Ketik</TombolTanahLiat>
          </div>
        </section>
        <div className="flex flex-wrap items-center gap-[12px]">
          <div className="flex-[0_1_320px] rounded-[28px] border-[1.5px] border-line">{segmen}</div>
          <input
            type="search" aria-label="Cari transaksi" placeholder="Cari toko, kategori, dompet, nominal" value={cari ?? ''}
            onChange={(e) => setCari(e.target.value || undefined)}
            onKeyDown={(e) => { if (e.key === 'Escape' && cari) { e.stopPropagation(); setCari(undefined); } }}
            className="h-[52px] min-w-0 flex-[1_1_220px] rounded-[26px] border-2 border-field bg-surface px-[20px] text-[16px] font-semibold"
          />
        </div>
        {hari.length
          ? <TabelTransaksi isi={hari.flatMap((h) => h.isi)} data={data} kini={kini} terpilih={terpilih} onPilih={(id) => onBuka(`transaksi/${id}`)} />
          : <p className="text-[16px] leading-[24px] text-muted">{kosong}</p>}
        </div>
        {panel}
      </div>
    </main>
  );

  return (
    <><LayarUtama tab="transaksi" onFoto={onFoto} onKetik={onKetik} garis>
      <Zone tinggi={204}>
        {cari === undefined ? <Kepala judul="Transaksi">{tombolCari}</Kepala> : (
          <div className="flex h-[56px] items-center gap-[8px] px-[16px]">
            <input
              autoFocus type="search" enterKeyHint="search" aria-label="Kata yang dicari" placeholder="Toko, kategori, dompet, nominal"
              value={cari} onChange={(e) => setCari(e.target.value)} onKeyDown={(e) => { if (e.key === 'Escape') setCari(undefined); }}
              className="h-[48px] min-w-0 flex-1 rounded-[24px] border-2 border-field bg-surface px-[16px] text-[16px] font-semibold [&::-webkit-search-cancel-button]:hidden"
            />
            {tombolCari}
          </div>
        )}
        <div className="px-[16px] pt-[4px]">
          <div className="text-[14px] leading-[20px] font-semibold text-muted">{label}</div>
          <AngkaUtama nilai={angka} />
          <div className="mt-[6px]">
            {segmen}
          </div>
        </div>
      </Zone>
      <div tabIndex={0} aria-label="Daftar transaksi" role="region" className="min-h-0 flex-1 overflow-y-auto [scrollbar-width:none] -outline-offset-2">
        <div className="mx-auto max-w-[480px] px-[16px] pt-[12px]">
          {hari.map((h) => (
            <section key={h.tanggal} className="mb-[8px]">
              <div className="flex justify-between py-[4px] text-[14px] leading-[20px] font-bold text-muted">
                <h2>{namaTanggal(h.tanggal, kini)}</h2>
                {saring === 'semua' && !cari && h.jumlah !== 0 && <span>{bertanda(h.jumlah)}</span>}
              </div>
              {h.isi.map((t) => <BarisTransaksi key={t.id} t={t} data={data} onClick={() => onBuka(`transaksi/${t.id}`)} />)}
            </section>
          ))}
          {!hari.length && (
            <p className="pt-[8px] text-[16px] leading-[24px] text-muted">{kosong}</p>
          )}
        </div>
      </div>
    </LayarUtama>{panel}</>
  );
}

/** Untuk catatan yang tidak bisa diubah: milik orang lain, atau penyesuaian saldo. */
type Rincian = { t: Transaksi; data: Data; kini?: string; onHapus?: () => void; onLihatNota?: (id: string) => void };

export function BarisRincian({ t, data, kini = hariIni() }: Rincian) {
  const u = uraikan(t, data);
  const isi = [['Jenis', u.jenis], ['Dompet', u.dompet], ['Tanggal', tanggalLengkap(t.tanggal, kini)], ['Dicatat oleh', t.oleh], ['Catatan', t.catatan]];
  return (
    <Kartu>
      {isi.filter(([, x]) => x).map(([label, x]) => (
        <div key={label} className="flex min-h-[56px] items-center justify-between gap-[16px] px-[16px] py-[10px] text-[16px] leading-[22px]">
          <span className="flex-none text-muted">{label}</span>
          <span className="min-w-0 text-right font-bold break-words">{x}</span>
        </div>
      ))}
    </Kartu>
  );
}

export function IsiRincian({ onHapus, onLihatNota, ...p }: Rincian) {
  return (
    <>
      <BarisRincian {...p} />
      <TombolNota notaId={p.t.notaId} onLihat={onLihatNota} />
      {onHapus
        ? <button type="button" onClick={onHapus} className="mt-auto h-[48px] text-[16px] font-bold text-danger">Hapus catatan</button>
        : <p className="text-[14px] leading-[20px] text-muted">Hanya {p.t.oleh} atau admin yang bisa mengubah catatan ini.</p>}
    </>
  );
}

export function LayarRincian({ onKembali, ...p }: Rincian & { onKembali: () => void }) {
  const u = uraikan(p.t, p.data);
  return (
    <div className="flex min-h-dvh flex-col">
      <ZoneJudul judul={u.nominal} onKembali={onKembali}>{u.judul}</ZoneJudul>
      <div className="mx-auto flex w-full max-w-[480px] flex-1 flex-col gap-[12px] px-[16px] pt-[24px] pb-[calc(12px+var(--bawah))]">
        <IsiRincian {...p} />
      </div>
    </div>
  );
}
