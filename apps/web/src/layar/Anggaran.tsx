import { useState } from 'react';
import { hitungAnggaran, teksSisa, type BarisAnggaran, type Peringatan } from '../anggaran.ts';
import type { Panggil } from '../api.ts';
import { hariIni, rupiah, type Data } from '../catatan.ts';
import { AngkaUtama } from '../komponen/AngkaUtama.tsx';
import { Label } from '../komponen/Formulir.tsx';
import { Ikon } from '../komponen/Ikon.tsx';
import { IkonKategori } from '../komponen/IkonKategori.tsx';
import { IsianRupiah } from '../komponen/IsianRupiah.tsx';
import { Kepala } from '../komponen/LayarUtama.tsx';
import { Lembar } from '../komponen/Lembar.tsx';
import { KartuPilih, Kisi } from '../komponen/Pilihan.tsx';
import { Rak } from '../komponen/Rak.tsx';
import { TombolKembali } from '../komponen/TombolKembali.tsx';
import { TombolTanahLiat } from '../komponen/TombolTanahLiat.tsx';
import { Kawung, Zone } from '../komponen/Zone.tsx';
import { namaBulan } from '../laporan.ts';
import { useMinLebar } from '../lebar.ts';
import { tanggalPanjang } from './PeriksaNota.tsx';

const GAYA = { lewat: ['text-danger', 'coral'], hampir: ['text-[#7A4B00]', 'marigold'], aman: ['text-primary', 'green'] } as const;

function Baris({ b, urutan, onClick }: { b: BarisAnggaran; urutan: number; onClick?: () => void }) {
  const [teks, warna] = GAYA[b.status];
  const Wadah = onClick ? 'button' : 'div';
  return (
    <Wadah {...(onClick && { type: 'button', onClick, 'aria-label': `Ubah anggaran ${b.kategori.nama}, ${teksSisa(b)}` })} className="flex w-full flex-none items-center gap-[12px] text-left">
      <span aria-hidden className="size-[52px] flex-none overflow-hidden rounded-[18px]"><IkonKategori nama={b.kategori.ikon} kotak ukuran={52} /></span>
      <span className="min-w-0 flex-1">
        <span className="flex justify-between gap-[12px] text-[16px] leading-[22px] font-bold"><span className="truncate">{b.kategori.nama}</span><span className={`flex-none ${teks}`}>{teksSisa(b)}</span></span>
        <span aria-hidden className="mt-[4px] block h-[14px] overflow-hidden rounded-[7px] bg-zone">
          <span
            className={`tumbuh block h-[14px] rounded-[7px] ${b.terpakai ? 'min-w-[14px]' : ''}`}
            style={{ width: `${b.persen}%`, background: `var(--${warna})`, boxShadow: `inset 0 -4px 0 var(--${warna}-dark)`, animationDelay: `${urutan * 0.07}s` }}
          />
        </span>
        <span className="mt-[2px] block text-[14px] leading-[20px] text-muted">{rupiah(b.terpakai)} dari {rupiah(b.batas)}</span>
      </span>
    </Wadah>
  );
}

type Simpan = (kategoriId: string, batas: number) => Promise<void>;

function LembarTambah({ data, onSimpan, onTutup }: { data: Data; onSimpan: Simpan; onTutup: () => void }) {
  const [pilih, setPilih] = useState<string>();
  const [batas, setBatas] = useState('');
  return (
    <Lembar judul="Anggaran untuk apa?" tombol="Simpan" mati={!pilih || !Number(batas)} onTutup={onTutup} onSetuju={() => onSimpan(pilih!, Number(batas))}>
      <Kisi rapat>{belumDiatur(data).map((k) => <KartuPilih key={k.id} rapat gambar={<IkonKategori nama={k.ikon} />} nama={k.nama} terpilih={k.id === pilih} onClick={() => setPilih(k.id)} />)}</Kisi>
      <IsiBatas batas={batas} onUbah={setBatas} />
    </Lembar>
  );
}

function LembarUbah({ b, onSimpan, onTutup }: { b: BarisAnggaran; onSimpan: Simpan; onTutup: () => void }) {
  const [batas, setBatas] = useState(String(b.batas));
  const [hapus, setHapus] = useState(false);
  if (hapus) return (
    <Lembar key="hapus" judul={`Hapus anggaran ${b.kategori.nama}?`} tombol="Hapus" bahaya onTutup={onTutup} onSetuju={() => onSimpan(b.kategori.id, 0)}>
      <p className="text-[16px] leading-[24px]">Tidak ada batas dan peringatan lagi mulai bulan ini. Catatan uangnya tetap ada.</p>
    </Lembar>
  );
  return (
    <Lembar judul={`Anggaran ${b.kategori.nama}`} tombol="Simpan" mati={!Number(batas)} onTutup={onTutup} onSetuju={() => onSimpan(b.kategori.id, Number(batas))}>
      <IsiBatas batas={batas} onUbah={setBatas} />
      <button type="button" onClick={() => setHapus(true)} className="h-[48px] self-start text-[16px] font-bold text-danger">Hapus anggaran</button>
    </Lembar>
  );
}

const IsiBatas = ({ batas, onUbah }: { batas: string; onUbah: (x: string) => void }) => (
  <>
    <Label htmlFor="batas">Batas sebulan</Label>
    <IsianRupiah id="batas" nilai={batas} onUbah={onUbah} />
    <p className="text-[14px] leading-[20px] text-muted">Berlaku mulai bulan ini dan berlanjut ke bulan berikutnya.</p>
  </>
);

const belumDiatur = ({ kategori, anggaran = [] }: Data) => kategori.filter((k) => k.jenis === 'keluar' && !k.arsip && !anggaran.some((a) => a.kategoriId === k.id));

export function LayarAnggaran({ data, kini = hariIni(), panggil, onSegar, onKembali }: {
  data: Data; kini?: string; panggil: Panggil; onSegar: () => Promise<void>; onKembali: () => void;
}) {
  const [lembar, setLembar] = useState<string>(); // id kategori, atau "tambah"
  const lebar = useMinLebar(768);
  const admin = data.user.role === 'admin';
  const { baris, batas, sisa } = hitungAnggaran(data);
  const tutup = () => setLembar(undefined);
  const simpan: Simpan = async (id, n) => { await panggil(`anggaran/${id}`, { batas: n }); await onSegar(); tutup(); };

  const judul = `Anggaran ${namaBulan(data.periode.nama, kini)}`;
  const hari = (Date.parse(data.periode.selesai) - Date.parse(kini)) / 86400_000 + 1;
  const sampai = hari === 1 ? 'untuk hari ini saja' : `untuk ${hari} hari lagi, sampai ${tanggalPanjang(data.periode.selesai).replace(' ', '\u00a0')}`;
  const label = !baris.length ? 'Belum ada anggaran' : sisa < 0 ? 'Sudah lewat' : 'Masih boleh belanja';
  const keterangan = !baris.length ? 'Batasi belanja per kategori, nanti diingatkan sebelum habis.' : sisa < 0 ? `dari anggaran ${rupiah(batas)}` : sampai;
  const daftar = baris.map((b, i) => <Baris key={b.kategori.id} b={b} urutan={i} onClick={admin ? () => setLembar(b.kategori.id) : undefined} />);
  const catatan = !admin && <p className="text-[14px] leading-[20px] text-muted">Anggaran diatur oleh admin.</p>;
  const tambah = admin && belumDiatur(data).length > 0;
  const isiTombol = <><Ikon nama="tambah" ukuran={22} tebal={2.6} />Tambah anggaran</>;
  const terpilih = baris.find((b) => b.kategori.id === lembar);
  const isiLembar = lembar === 'tambah' ? <LembarTambah data={data} onSimpan={simpan} onTutup={tutup} /> : terpilih && <LembarUbah b={terpilih} onSimpan={simpan} onTutup={tutup} />;
  const kepala = <Kepala judul={judul} kiri={<TombolKembali onClick={onKembali} />} />;

  if (lebar) return (
    <main className="px-[32px] pt-[calc(28px+var(--atas))] pb-[28px]">
      <div className="mx-auto flex max-w-[720px] flex-col gap-[24px]">
        <section className="relative rounded-[40px] bg-zone px-[20px] pt-[12px] pb-[28px]">
          <div className="absolute inset-0 overflow-hidden rounded-[40px]"><Kawung /></div>
          <div className="relative">{kepala}</div>
          <div className="relative flex items-end justify-between gap-[16px] px-[16px]">
            <div className="min-w-0">
              <div className="text-[16px] leading-[24px] font-bold text-muted">{label}</div>
              {baris.length > 0 && <AngkaUtama besar nilai={Math.abs(sisa)} />}
              <p className="mt-[8px] text-[16px] leading-[24px] font-semibold text-muted">{keterangan}</p>
            </div>
            <div className="flex-none"><Rak ukuran={96} lebar={140} /></div>
          </div>
        </section>
        {(daftar.length > 0 || catatan) && <section aria-label="Anggaran per kategori" className="flex flex-col gap-[20px] rounded-[28px] border-[1.5px] border-line bg-surface p-[20px]">{daftar}{catatan}</section>}
        {tambah && <div className="flex"><TombolTanahLiat type="button" rendah lebar={220} onClick={() => setLembar('tambah')}>{isiTombol}</TombolTanahLiat></div>}
      </div>
      {isiLembar}
    </main>
  );
  return (
    <div className="flex h-dvh flex-col">
      <Zone tinggi={250}>
        {kepala}
        <div className="relative h-[194px] px-[16px] pt-[4px]">
          <div className="text-[14px] leading-[20px] font-semibold text-muted">{label}</div>
          {baris.length > 0 && <AngkaUtama nilai={Math.abs(sisa)} />}
          <p className="mt-[6px] w-[170px] text-[14px] leading-[20px] font-semibold text-muted">{keterangan}</p>
          <div className="absolute right-[16px] bottom-[18px]"><Rak ukuran={84} lebar={130} /></div>
        </div>
      </Zone>
      <div tabIndex={0} role="region" aria-label="Anggaran per kategori" className="min-h-0 flex-1 overflow-y-auto -outline-offset-2 [scrollbar-width:none]">
        <div className="mx-auto flex max-w-[480px] flex-col gap-[18px] px-[16px] pt-[22px] pb-[22px]">{daftar}{catatan}</div>
      </div>
      {tambah && <div className="mx-auto flex w-full max-w-[480px] flex-none px-[16px] pt-[12px] pb-[calc(12px+var(--bawah))]"><TombolTanahLiat type="button" onClick={() => setLembar('tambah')}>{isiTombol}</TombolTanahLiat></div>}
      {isiLembar}
    </div>
  );
}

/** Peringatan 80% dan 100% di atas layar mana pun, sampai ditutup. */
export const KartuPeringatan = ({ p, onLihat, onTutup }: { p: Peringatan; onLihat: () => void; onTutup: () => void }) => (
  <div className="muncul fixed inset-x-0 top-[calc(8px+var(--atas))] z-5 mx-auto w-full max-w-[480px] px-[16px] md:left-[88px] lg:left-[232px]">
    <div role="alert" className="flex min-h-[64px] items-center gap-[12px] rounded-[24px] bg-warn-bg py-[8px] pr-[4px] pl-[8px] text-warn-text shadow-[0_8px_24px_rgba(29,58,49,0.18)]">
      <IkonKategori nama={p.baris.kategori.ikon} kotak />
      <span className="min-w-0 flex-1 text-[14px] leading-[20px]">
        <span className="block text-[16px] leading-[22px] font-bold break-words">{p.judul}</span>
        {p.isi}
      </span>
      <button type="button" onClick={onLihat} className="h-[48px] flex-none px-[4px] text-[14px] font-bold">Lihat</button>
      <button type="button" aria-label="Tutup peringatan" onClick={onTutup} className="flex size-[48px] flex-none items-center justify-center"><Ikon nama="tutup" ukuran={20} /></button>
    </div>
  </div>
);
