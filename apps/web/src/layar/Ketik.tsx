import { useEffect, useState } from 'react';
import { pesanGalat, SesiBerakhir, type Panggil } from '../api.ts';
import { hariIni, NOMINAL_DIGIT, ribuan, tanggalLengkap, terakhirku, type Arah, type Data, type Transaksi } from '../catatan.ts';
import { TeksAngka } from '../komponen/AngkaUtama.tsx';
import { Celengan } from '../komponen/Celengan.tsx';
import { Isian, Label, Peringatan } from '../komponen/Formulir.tsx';
import { Ikon } from '../komponen/Ikon.tsx';
import { IkonKategori } from '../komponen/IkonKategori.tsx';
import { Kepala } from '../komponen/LayarUtama.tsx';
import { Lembar } from '../komponen/Lembar.tsx';
import { gayaChip, KartuPilih, Kisi, Segmen } from '../komponen/Pilihan.tsx';
import { TombolKembali } from '../komponen/TombolKembali.tsx';
import { TombolTanahLiat } from '../komponen/TombolTanahLiat.tsx';
import { TombolNota } from '../komponen/TombolNota.tsx';
import { Zone } from '../komponen/Zone.tsx';
import { uuid } from '../uuid.ts';
import { LembarKategori } from './Kategori.tsx';

type Jenis = Arah | 'pindah';
export const JENIS: [Jenis, string][] = [['keluar', 'Uang keluar'], ['masuk', 'Uang masuk'], ['pindah', 'Pindah']];
/** `nominal` berupa digit yang diketik, supaya "0" di depan dan tombol hapus sederhana. */
export type Isi = { id: string; jenis: Jenis; nominal: string; dompetId?: string; dompetTujuanId?: string; kategoriId?: string; tanggal: string; catatan: string; berulangId?: string; jatuhTempo?: string };

/** Dompet dan kategori terakhir menjadi pilihan awal (PRD 5.2). */
export function pilihanAwal(data: Data, jenis: Jenis) {
  const t = terakhirku(data, jenis);
  const dompet = data.dompet.filter((d) => !d.arsip);
  const dompetId = dompet.find((d) => d.id === t?.dompetId)?.id ?? dompet[0]?.id;
  return {
    dompetId,
    dompetTujuanId: jenis === 'pindah' ? dompet.find((d) => d.id === t?.dompetTujuanId && d.id !== dompetId)?.id : undefined,
    kategoriId: data.kategori.find((k) => k.id === t?.kategoriId && !k.arsip)?.id,
  };
}

export const isiBaru = (data: Data): Isi => ({ id: uuid(), jenis: 'keluar', nominal: '', tanggal: hariIni(), catatan: '', ...pilihanAwal(data, 'keluar') });
export const isiLama = (t: Transaksi): Isi => ({
  id: t.id, jenis: t.jenis as Jenis, nominal: String(t.nominal), dompetId: t.dompetId, dompetTujuanId: t.dompetTujuanId ?? undefined,
  kategoriId: t.kategoriId ?? undefined, tanggal: t.tanggal, catatan: t.catatan,
});

export const lengkap = (isi: Isi) =>
  Number(isi.nominal) > 0 && !!isi.dompetId && !!(isi.jenis === 'pindah' ? isi.dompetTujuanId : isi.kategoriId);

/** Menyimpan catatan `lengkap`. Yang baru masuk antrean, jadi berhasil juga saat offline. */
export type Simpan = (isi: Isi, mengubah: boolean) => Promise<void>;

const teksNominal = (isi: Isi) => `${{ keluar: '−', masuk: '+', pindah: '' }[isi.jenis]}Rp${ribuan(isi.nominal || '0')}`;
const TOMBOL = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '000', '0', '⌫'];

/** `persisMockup` hanya untuk pratinjau: mockup belum memuat Pindah dan catatan. */
export function LayarBerapa({ isi, ubah, data, mengubah, persisMockup, onKembali, onLanjut }: {
  isi: Isi; ubah: (x: Partial<Isi>) => void; data: Data; mengubah?: boolean; persisMockup?: boolean; onKembali: () => void; onLanjut: () => void;
}) {
  const tekan = (t: string) => ubah({
    nominal: t === '⌫' ? isi.nominal.slice(0, -1) : (isi.nominal + t).replace(/^0+/, '').slice(0, NOMINAL_DIGIT),
  });
  return (
    <div className="flex min-h-dvh flex-col">
      <Zone tinggi={212}>
        <Kepala judul="Berapa?" kiri={<TombolKembali onClick={onKembali} />}>
          {!mengubah && <span className="text-[14px] font-semibold text-muted">1 dari 2</span>}
        </Kepala>
        <div className="px-[16px] pt-[4px]">
          <div aria-live="polite"><TeksAngka warna={isi.jenis === 'masuk' ? 'text-primary' : undefined}>{teksNominal(isi)}</TeksAngka></div>
          <div className="mt-[12px]">
            <Segmen besar pilihan={persisMockup ? JENIS.slice(0, 2) : JENIS} nilai={isi.jenis} onPilih={(j) => { if (j !== isi.jenis) ubah({ jenis: j, ...pilihanAwal(data, j) }); }} />
          </div>
        </div>
      </Zone>
      <div className="mx-auto flex w-full max-w-[480px] flex-1 items-end px-[16px] pt-[12px]">
        <div className="grid w-full grid-cols-[repeat(3,minmax(0,1fr))] gap-[12px]">
          {TOMBOL.map((t) => (
            <button
              key={t} type="button" aria-label={t === '⌫' ? 'Hapus satu angka' : t} onClick={() => tekan(t)}
              className="h-[clamp(52px,calc((100dvh-402px)/4),84px)] touch-manipulation rounded-[28px] bg-surface pb-[4px] text-[26px] font-bold shadow-[inset_0_-5px_0_var(--key-edge),0_0_0_1.5px_var(--key-edge)]"
            >
              {t}
            </button>
          ))}
        </div>
      </div>
      <div className="mx-auto flex w-full max-w-[480px] px-[16px] pt-[18px] pb-[calc(12px+var(--bawah))]">
        <TombolTanahLiat type="button" disabled={!isi.nominal} onClick={onLanjut}>Lanjut</TombolTanahLiat>
      </div>
    </div>
  );
}

const PilihDompet = ({ data, nilai, kecuali, onPilih }: { data: Data; nilai?: string; kecuali?: string; onPilih: (id: string) => void }) => (
  <Kisi>
    {data.dompet.filter((d) => (!d.arsip || d.id === nilai) && d.id !== kecuali).map((d) => (
      <KartuPilih key={d.id} gambar={<Celengan hewan={d.hewan} ukuran={44} />} nama={d.nama} terpilih={d.id === nilai} onClick={() => onPilih(d.id)} />
    ))}
  </Kisi>
);

/** `rapat`: empat kolom kalau tempatnya cukup, untuk dialog laptop. */
export const PilihKategori = ({ isi, ubah, data, rapat }: { isi: Isi; ubah: (x: Partial<Isi>) => void; data: Data; rapat?: boolean }) => (
  <Kisi rapat={rapat}>
    {data.kategori.filter((k) => k.jenis === isi.jenis && (!k.arsip || k.id === isi.kategoriId)).map((k) => (
      <KartuPilih key={k.id} rapat={rapat} gambar={<IkonKategori nama={k.ikon} />} nama={k.nama} terpilih={k.id === isi.kategoriId} onClick={() => ubah({ kategoriId: k.id })} />
    ))}
  </Kisi>
);

export const fokusChip = 'focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-primary';

export const ChipTanggal = ({ nilai, kini, min, max = kini, onUbah }: { nilai: string; kini: string; min?: string; max?: string; onUbah: (t: string) => void }) => (
  <label className={`${gayaChip} ${fokusChip}`}>
    {tanggalLengkap(nilai, kini)}
    <input
      type="date" aria-label="Tanggal" required min={min} max={max} value={nilai}
      onClick={(e) => { try { e.currentTarget.showPicker(); } catch { /* browser membuka sendiri */ } }}
      onChange={(e) => { if (e.target.value) onUbah(e.target.value); }}
      className="absolute inset-0 size-full cursor-pointer opacity-0"
    />
  </label>
);

export function LayarUntukApa({ isi, ubah, data, kini = hariIni(), mengubah, ditolak, notaId, onLihatNota, persisMockup, panggil, onSimpan, onSegar, onKembali, onNominal, onHapus, onTersimpan }: {
  isi: Isi; ubah: (x: Partial<Isi>) => void; data: Data; kini?: string; mengubah?: boolean; ditolak?: string; persisMockup?: boolean;
  notaId?: string | null; onLihatNota?: (id: string) => void;
  panggil: Panggil; onSimpan: Simpan; onSegar: () => Promise<void>; onKembali: () => void; onNominal: () => void; onHapus?: () => void; onTersimpan: () => void;
}) {
  const [lembar, setLembar] = useState<'dompet' | 'kategori'>();
  const [pesan, setPesan] = useState('');
  const [sibuk, setSibuk] = useState(false);
  const pindah = isi.jenis === 'pindah';
  const dompet = data.dompet.find((d) => d.id === isi.dompetId);

  async function simpan() {
    setSibuk(true);
    setPesan('');
    try {
      await onSimpan(isi, !!mengubah);
      onTersimpan();
    } catch (e) {
      if (!(e instanceof SesiBerakhir)) setPesan(pesanGalat(e));
      setSibuk(false);
    }
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <Zone tinggi={128}>
        <Kepala judul={mengubah ? 'Ubah catatan' : pindah ? 'Dari mana ke mana?' : 'Untuk apa?'} kiri={<TombolKembali onClick={onKembali} />}>
          {mengubah
            ? <button type="button" onClick={onHapus} className="-mr-[12px] h-[48px] px-[12px] text-[14px] font-bold text-danger">Hapus</button>
            : <span className="text-[14px] font-semibold text-muted">2 dari 2</span>}
        </Kepala>
        <button type="button" aria-label={`${teksNominal(isi)}, ubah nominal`} onClick={onNominal} className="mx-[16px] mt-[4px] block text-left">
          <TeksAngka warna={isi.jenis === 'masuk' ? 'text-primary' : undefined}>{teksNominal(isi)}</TeksAngka>
        </button>
      </Zone>
      <div className="mx-auto flex w-full max-w-[480px] flex-1 flex-col gap-[12px] px-[16px] pt-[12px]">
        {ditolak && !pesan && <Peringatan>{ditolak}</Peringatan>}
        {pindah ? (
          <>
            <h2 className="text-[14px] leading-[20px] font-bold">Dari</h2>
            <PilihDompet data={data} nilai={isi.dompetId} onPilih={(id) => ubah({ dompetId: id, ...(id === isi.dompetTujuanId && { dompetTujuanId: undefined }) })} />
            <h2 className="mt-[8px] text-[14px] leading-[20px] font-bold">Ke</h2>
            <PilihDompet data={data} nilai={isi.dompetTujuanId} kecuali={isi.dompetId} onPilih={(id) => ubah({ dompetTujuanId: id })} />
          </>
        ) : (
          <PilihKategori isi={isi} ubah={ubah} data={data} />
        )}
        <div className="flex gap-[12px]">
          {!pindah && (
            <button type="button" onClick={() => setLembar('dompet')} className={gayaChip} aria-label={`Dompet: ${dompet?.nama ?? 'belum dipilih'}`}>
              {dompet && <Celengan hewan={dompet.hewan} ukuran={34} />}<span className="truncate">{dompet?.nama ?? 'Pilih dompet'}</span>
            </button>
          )}
          <ChipTanggal nilai={isi.tanggal} kini={kini} onUbah={(tanggal) => ubah({ tanggal })} />
        </div>
        {!persisMockup && (
          <>
            <Label htmlFor="catatan">Catatan (boleh kosong)</Label>
            <Isian id="catatan" autoCapitalize="sentences" autoComplete="off" maxLength={100} placeholder="Contoh: Toko Sumber Rejeki" value={isi.catatan} onChange={(e) => ubah({ catatan: e.target.value })} className="-mt-[4px]" />
          </>
        )}
        <TombolNota notaId={notaId} onLihat={onLihatNota} />
        {pesan && <Peringatan>{pesan}</Peringatan>}
      </div>
      <div className="sticky bottom-0 mx-auto flex w-full max-w-[480px] gap-[12px] bg-bg px-[16px] pt-[12px] pb-[calc(12px+var(--bawah))]">
        <TombolTanahLiat type="button" disabled={!lengkap(isi) || sibuk} onClick={simpan}>{sibuk ? 'Sebentar…' : 'Simpan'}</TombolTanahLiat>
        {!pindah && <TombolTanahLiat type="button" kedua lebar={112} aria-label="Kategori baru" onClick={() => setLembar('kategori')}><Ikon nama="tambah" ukuran={22} tebal={2.6} />Baru</TombolTanahLiat>}
      </div>
      {lembar === 'dompet' && (
        <Lembar judul="Pakai dompet mana?" onTutup={() => setLembar(undefined)}>
          <PilihDompet data={data} nilai={isi.dompetId} onPilih={(id) => { ubah({ dompetId: id }); setLembar(undefined); }} />
        </Lembar>
      )}
      {lembar === 'kategori' && !pindah && (
        <LembarKategori
          jenis={isi.jenis as Arah} panggil={panggil} onTutup={() => setLembar(undefined)}
          onTersimpan={async (id) => { await onSegar(); ubah({ kategoriId: id }); setLembar(undefined); }}
        />
      )}
    </div>
  );
}

/** Dua langkah mencatat, atau mengubah catatan `lama`. Isian bertahan selama berpindah langkah. */
export function AlurKetik({ lama, langkah, data, onLihatNota, panggil, onSimpan, onSegar, onBuka, onKembali, onHapus, onTersimpan }: {
  lama?: Transaksi; langkah: 'berapa' | 'apa'; data: Data; panggil: Panggil; onSimpan: Simpan; onSegar: () => Promise<void>;
  onLihatNota?: (id: string) => void;
  onBuka: (rute: string) => void; onKembali: () => void; onHapus?: () => void; onTersimpan: (id: string) => void;
}) {
  const [isi, setIsi] = useState(() => (lama ? isiLama(lama) : isiBaru(data)));
  const ubah = (x: Partial<Isi>) => setIsi((y) => ({ ...y, ...x }));
  const kosong = langkah === 'apa' && !isi.nominal;
  useEffect(() => { if (kosong) onKembali(); }, [kosong]); // tombol "maju" browser setelah tersimpan
  if (langkah === 'berapa') return (
    <LayarBerapa isi={isi} ubah={ubah} data={data} mengubah={!!lama} onKembali={onKembali} onLanjut={lama ? onKembali : () => onBuka('ketik/apa')} />
  );
  return (
    <LayarUntukApa
      isi={isi} ubah={ubah} data={data} mengubah={!!lama} ditolak={lama?.ditolak} notaId={lama?.notaId} onLihatNota={onLihatNota} panggil={panggil} onSimpan={onSimpan} onSegar={onSegar} onKembali={onKembali}
      onNominal={lama ? () => onBuka(`transaksi/${lama.id}/nominal`) : onKembali} onHapus={onHapus} onTersimpan={() => onTersimpan(isi.id)}
    />
  );
}
