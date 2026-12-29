import { useRef, useState, type ReactNode } from 'react';
import { pesanGalat, SesiBerakhir, type Panggil } from '../api.ts';
import { hariIni, ribuan, rupiah, tanggalPendek, type Data, type Dompet, type Kategori } from '../catatan.ts';
import { TeksAngka } from '../komponen/AngkaUtama.tsx';
import { Celengan } from '../komponen/Celengan.tsx';
import { Isian, Peringatan } from '../komponen/Formulir.tsx';
import { Ikon } from '../komponen/Ikon.tsx';
import { IkonKategori } from '../komponen/IkonKategori.tsx';
import { IsianRupiah } from '../komponen/IsianRupiah.tsx';
import { Kepala } from '../komponen/LayarUtama.tsx';
import { Lembar } from '../komponen/Lembar.tsx';
import { BarisChip, ChipGambar } from '../komponen/Pilihan.tsx';
import { TombolKembali } from '../komponen/TombolKembali.tsx';
import { TombolTanahLiat } from '../komponen/TombolTanahLiat.tsx';
import { Zone } from '../komponen/Zone.tsx';
import { kembarannya, selisihNota, tanggalFoto, type HasilNota, type Nota } from '../nota.ts';
import koin from '../../../../design/celengan/koin.svg?raw';
import { LembarKategori } from './Kategori.tsx';
import { fokusChip, lengkap, pilihanAwal, type Isi } from './Ketik.tsx';

/** Ayam menanyakan yang meragukan. */
const Tanya = ({ tombol, onClick, children }: { tombol?: string; onClick?: () => void; children: ReactNode }) => (
  <div role="alert" className="flex items-center gap-[12px] rounded-[24px] bg-warn-bg py-[8px] pr-[10px] pl-[12px] text-warn-text">
    <span aria-hidden className="flex-none"><Celengan hewan="ayam" ukuran={60} /></span>
    <p className="flex-1 text-[14px] leading-[20px] font-semibold">{children}</p>
    {tombol && (
      <button type="button" onClick={onClick} className="h-[48px] flex-none rounded-[24px] bg-[#F7B733] px-[16px] pb-[4px] text-[14px] font-bold text-[#3D2800] shadow-[inset_0_-4px_0_#D98F14]">{tombol}</button>
    )}
  </div>
);

const IsiBaris = ({ label, children }: { label: string; children: ReactNode }) => (
  <>
    <span className="w-[64px] flex-none text-[14px] leading-[20px] font-semibold text-muted">{label}</span>
    <span className="min-w-0 flex-1 truncate text-[16px] font-bold">{children}</span>
    <Ikon nama="panah" ukuran={20} />
  </>
);

export const DaftarItem = ({ hasil }: { hasil: HasilNota }) => (
  <dl className="text-[16px] leading-[22px]">
    {[...hasil.item.map((x) => [x.jumlah && x.jumlah !== 1 ? `${x.nama} × ${String(x.jumlah).replace('.', ',')}` : x.nama, x.subtotal] as const),
      ...(hasil.diskon ? [['Diskon', -hasil.diskon] as const] : []), ...(hasil.biaya ? [['Pajak dan biaya', hasil.biaya] as const] : [])]
      .map(([nama, n], i) => (
        <div key={i} className={`flex justify-between gap-[16px] py-[10px] ${i ? 'border-t border-line' : ''}`}>
          <dt className="min-w-0 break-words">{nama}</dt><dd className="flex-none font-bold">{rupiah(n)}</dd>
        </div>
      ))}
  </dl>
);

export const tanggalPanjang = (t: string) => new Date(t).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', timeZone: 'UTC' });

/** Pilihan awal mengikuti nota terakhirku, kalau ada. */
function awalNota(n: Nota, data: Data, kini: string): Isi {
  const dariNota = data.transaksi.filter((t) => t.notaId && t.milikku);
  const { dompetId, kategoriId } = pilihanAwal(dariNota.length ? { ...data, transaksi: dariNota } : data, 'keluar');
  const h = n.hasil;
  const difoto = tanggalFoto(n);
  return { id: n.id, jenis: 'keluar', nominal: String(h?.total || ''), dompetId, kategoriId, tanggal: h?.tanggal ?? (difoto > kini ? kini : difoto), catatan: (h?.toko ?? '').slice(0, 100) };
}

/** Paling besar 46 px, mengecil supaya foto di sampingnya (92 px) tetap muat. Satu huruf kira-kira 0,56 em. */
const ukuranTotal = (teks: string) => `min(46px, calc((100cqw - 104px) / ${(teks.length * 0.56).toFixed(2)}))`;

/** `contoh`: gambar nota untuk pratinjau, pengganti foto. */
export function LayarPeriksa({ nota, data, kini = hariIni(), contoh, panggil, onSegar, onKembali, onBuang, onSimpan }: {
  nota: Nota; data: Data; kini?: string; contoh?: ReactNode; panggil: Panggil; onSegar: () => Promise<void>; onKembali: () => void;
  onBuang: () => Promise<void>; onSimpan: (isi: Isi) => Promise<void>;
}) {
  const [isi, setIsi] = useState(() => awalNota(nota, data, kini));
  const [kategoriAwal] = useState(isi.kategoriId);
  const [ketikan, setKetikan] = useState('');
  const [lembar, setLembar] = useState<'total' | 'toko' | 'foto' | 'item' | 'kategori'>();
  const [tanggalDiubah, setTanggalDiubah] = useState(false);
  const [sibuk, setSibuk] = useState(false);
  const [pesan, setPesan] = useState('');
  const inputTanggal = useRef<HTMLInputElement>(null);
  const ubah = (x: Partial<Isi>) => setIsi((y) => ({ ...y, ...x }));
  const tutup = () => setLembar(undefined);
  const ketik = (l: 'total' | 'toko', awal: string) => { setKetikan(awal); setLembar(l); };
  const { hasil } = nota;
  const total = Number(isi.nominal);
  const selisih = selisihNota(hasil, total);
  const kembar = total > 0 && kembarannya(data, { toko: isi.catatan, tanggal: isi.tanggal, total });
  // Yang terpilih di awal tampil paling kiri, supaya tidak perlu digeser.
  const kategori = data.kategori.filter((k) => k.jenis === 'keluar' && (!k.arsip || k.id === isi.kategoriId))
    .sort((a, b) => Number(b.id === kategoriAwal) - Number(a.id === kategoriAwal));

  function pilihTanggal() {
    try { inputTanggal.current?.showPicker(); } catch { inputTanggal.current?.focus(); }
  }
  async function simpan() {
    setSibuk(true);
    setPesan('');
    try {
      await onSimpan(isi);
    } catch (e) {
      if (!(e instanceof SesiBerakhir)) setPesan(pesanGalat(e));
      setSibuk(false);
    }
  }

  return (
    <div className="md:flex">
      <div className="sticky top-0 hidden h-dvh min-w-0 flex-1 items-center justify-center bg-primary-dark p-[32px] md:flex">
        {contoh ?? <img src={nota.foto} alt="Foto nota" className="max-h-full max-w-full rounded-[16px] object-contain" />}
      </div>
      <div className="flex min-h-dvh flex-col md:w-[420px] md:flex-none lg:w-[480px]">
        <Zone tinggi={182}>
          <Kepala judul="Sudah benar?" kiri={<TombolKembali onClick={onKembali} />} />
          <div className="@container mx-[16px]"><div className="flex items-start justify-between">
            <div className="pt-[4px]">
              <div className="text-[14px] leading-[20px] font-semibold text-muted">Total nota</div>
              <button type="button" aria-label={`Ubah total, Rp${ribuan(total)}`} onClick={() => ketik('total', isi.nominal)} className="block text-left leading-[56px] font-extrabold tracking-[-0.035em] whitespace-nowrap" style={{ fontSize: ukuranTotal(`Rp${ribuan(total)}`) }}>Rp{ribuan(total)}</button>
              {selisih !== undefined && (
                <button type="button" onClick={() => setLembar('item')} className={`relative flex items-center gap-[6px] text-left text-[14px] leading-[20px] font-bold after:absolute after:-inset-y-[14px] after:inset-x-0 ${selisih ? 'text-warn-text' : 'text-primary'}`}>
                  {selisih ? `Beda ${rupiah(Math.abs(selisih))} dengan ${hasil!.item.length} item` : <><Ikon nama="centang" ukuran={18} tebal={3} />Cocok dengan {hasil!.item.length} item</>}
                </button>
              )}
            </div>
            <button type="button" aria-label="Perbesar foto nota" onClick={() => setLembar('foto')} className="relative h-[104px] w-[92px] flex-none overflow-hidden rounded-[24px] bg-primary-dark">
              <span className="absolute top-[10px] left-[12px] h-[110px] w-[68px] -rotate-4 overflow-hidden">
                {contoh ? <span className="block w-[280px] origin-top-left scale-[.243] text-left">{contoh}</span> : <img src={nota.foto} alt="" className="size-full object-cover object-top" />}
              </span>
            </button>
          </div></div>
        </Zone>
        <div className="mx-auto flex w-full max-w-[480px] flex-1 flex-col gap-[12px] px-[16px] pt-[12px]">
          {!hasil && !total && (
            <Tanya tombol="Isi" onClick={() => ketik('total', '')}>
              {nota.gagal ? 'Notanya belum terbaca. Fotonya tetap tersimpan, isi totalnya saja.' : 'Totalnya berapa? Fotonya ikut tersimpan.'}
            </Tanya>
          )}
          {hasil && !hasil.tanggal && !tanggalDiubah && <Tanya tombol="Ganti" onClick={pilihTanggal}>Tanggalnya agak buram. Betul {tanggalPanjang(isi.tanggal)}?</Tanya>}
          {hasil && !total && <Tanya tombol="Isi" onClick={() => ketik('total', '')}>Totalnya tidak terbaca. Berapa totalnya?</Tanya>}
          {!!selisih && <Tanya tombol="Lihat" onClick={() => setLembar('item')}>Isinya berjumlah {rupiah(total + selisih)}. Cek totalnya, ya.</Tanya>}
          {kembar && <Tanya>Nota yang sama sepertinya sudah dicatat {kembar.oleh}, {tanggalPendek(kembar.tanggal)}. Simpan kalau memang belanja lagi.</Tanya>}
          <div className="rounded-[24px] border-[1.5px] border-line bg-surface px-[16px]">
            <button type="button" onClick={() => ketik('toko', isi.catatan)} className="flex h-[58px] w-full items-center gap-[12px] text-left">
              <IsiBaris label="Toko">{isi.catatan || <span className="font-semibold text-muted">Belum diisi</span>}</IsiBaris>
            </button>
            <label className={`relative flex h-[58px] w-full items-center gap-[12px] border-t border-line ${fokusChip}`}>
              <IsiBaris label="Tanggal">{tanggalPendek(isi.tanggal)} {isi.tanggal.slice(0, 4)}</IsiBaris>
              <input
                ref={inputTanggal} type="date" aria-label="Tanggal" required max={kini} value={isi.tanggal} onClick={pilihTanggal}
                onChange={(e) => { if (e.target.value) { ubah({ tanggal: e.target.value }); setTanggalDiubah(true); } }}
                className="absolute inset-0 size-full cursor-pointer opacity-0"
              />
            </label>
          </div>
          <h2 className="mt-[4px] -mb-[4px] text-[16px] leading-[24px] font-bold">Untuk apa?</h2>
          <BarisChip>
            {kategori.map((k: Kategori) => (
              <ChipGambar key={k.id} gambar={<IkonKategori nama={k.ikon} ukuran={32} />} nama={k.nama} terpilih={k.id === isi.kategoriId} onClick={() => ubah({ kategoriId: k.id })} />
            ))}
            <ChipGambar gambar={<Ikon nama="tambah" />} nama="Kategori baru" onClick={() => setLembar('kategori')} />
          </BarisChip>
          <h2 className="mt-[4px] -mb-[4px] text-[16px] leading-[24px] font-bold">Bayar dari</h2>
          <BarisChip>
            {data.dompet.filter((d) => !d.arsip).map((d: Dompet) => (
              <ChipGambar key={d.id} gambar={<Celengan hewan={d.hewan} ukuran={38} />} nama={d.nama} terpilih={d.id === isi.dompetId} onClick={() => ubah({ dompetId: d.id })} />
            ))}
          </BarisChip>
          {pesan && <Peringatan>{pesan}</Peringatan>}
        </div>
        <div className="sticky bottom-0 mx-auto flex w-full max-w-[480px] bg-bg px-[16px] pt-[12px] pb-[calc(12px+var(--bawah))]">
          <TombolTanahLiat type="button" disabled={!lengkap(isi) || sibuk} onClick={simpan}>{sibuk ? 'Sebentar…' : 'Simpan'}</TombolTanahLiat>
        </div>
      </div>
      {lembar === 'total' && (
        <Lembar judul="Totalnya berapa?" tombol="Pakai" mati={!Number(ketikan)} onTutup={tutup} onSetuju={async () => { ubah({ nominal: ketikan }); tutup(); }}>
          <IsianRupiah id="total" aria-label="Total nota" autoFocus nilai={ketikan} onUbah={setKetikan} />
        </Lembar>
      )}
      {lembar === 'toko' && (
        <Lembar judul="Belanja di mana?" tombol="Pakai" onTutup={tutup} onSetuju={async () => { ubah({ catatan: ketikan.trim() }); tutup(); }}>
          <Isian id="toko" aria-label="Nama toko" autoFocus autoCapitalize="words" autoComplete="off" maxLength={100} placeholder="Contoh: Toko Sumber Rejeki" value={ketikan} onChange={(e) => setKetikan(e.target.value)} />
        </Lembar>
      )}
      {lembar === 'item' && hasil && <Lembar judul={`${hasil.item.length} item`} onTutup={tutup}><DaftarItem hasil={hasil} /></Lembar>}
      {lembar === 'foto' && (
        <Lembar judul="Foto nota" tombol="Buang foto" bahaya onTutup={tutup} onSetuju={onBuang}>
          {contoh ?? <img src={nota.foto} alt="Foto nota" className="w-full rounded-[16px]" />}
        </Lembar>
      )}
      {lembar === 'kategori' && (
        <LembarKategori jenis="keluar" panggil={panggil} onTutup={tutup} onTersimpan={async (id) => { await onSegar(); ubah({ kategoriId: id }); tutup(); }} />
      )}
    </div>
  );
}

const KELOPAK = [[16, 50, 40, 62, '#CDE9DA'], [12, 135, 34, 54, '#EAF7F0'], [8, 218, 26, 42, '#FFFFFF']] as const;
const TABURAN = [[289, 330, '#EE6247', 0], [14, 281, '#B8322A', 32], [293, 236, '#EE6247', 85], [91, 397, '#B8322A', 117],
  [306, 293, '#5C8FDD', 149], [85, 337, '#F7B733', 1], [305, 352, '#0E735A', 33], [93, 280, '#EE6247', 65]] as const;

/** Setelah nota disimpan. `sisa` diisi mulai tahap 5 (anggaran). */
export function LayarTercatat({ toko, dompet, lain, nominal, kategori, sisa, onSelesai, onFotoLagi }: {
  toko: string; dompet: Dompet; lain: Dompet[]; nominal: number; kategori?: Kategori; sisa?: { nominal: number; persen: number }; onSelesai: () => void; onFotoLagi: () => void;
}) {
  const [kiri, kanan] = lain;
  return (
    <div className="relative flex min-h-dvh flex-col overflow-hidden bg-zone">
      <svg width="700" height="700" viewBox="0 0 600 600" aria-hidden className="mekar absolute top-[calc(var(--atas)-24px)] left-[calc(50%-350.5px)] overflow-visible">
        {KELOPAK.flatMap(([n, cy, rx, ry, warna]) => Array.from({ length: n }, (_, i) => (
          <ellipse key={`${n}-${i}`} cx="300" cy={cy} rx={rx} ry={ry} fill={warna} transform={`rotate(${(i * 360) / n} 300 300)`} />
        )))}
      </svg>
      <svg width="393" height="852" viewBox="0 0 393 852" aria-hidden className="tebar absolute top-[calc(var(--atas)-40px)] left-[calc(50%-196.5px)] origin-[196px_330px]">
        {TABURAN.map(([x, y, warna, r]) => <ellipse key={`${x}`} cx={x} cy={y} rx="4.5" ry="9" fill={warna} transform={`rotate(${r} ${x} ${y})`} />)}
      </svg>
      <div className="relative mt-(--atas) flex flex-1 flex-col items-center px-[16px] pt-[52px] text-center">
        <h1 className="text-[36px] leading-[44px] font-extrabold tracking-[-0.03em]">Tercatat!</h1>
        <p className="mt-[2px] max-w-full text-[16px] leading-[24px] font-semibold break-words text-muted">{[toko, dompet.nama].filter(Boolean).join(' · ')}</p>
        <div className="relative z-1 mt-[52px] flex w-[330px] items-end justify-center">
          <span aria-hidden className="jatuh absolute top-[34px] left-[164px] block size-[46px] opacity-0 [&>svg]:size-full" dangerouslySetInnerHTML={{ __html: koin }} />
          {kiri && <div className="mr-[-14px] [animation:hop_.5s_1.25s_ease-out_2]"><Celengan senang hewan={kiri.hewan} ukuran={92} /></div>}
          <div className="relative mb-[5px] [animation:hop_.55s_1.05s_ease-out_2]"><Celengan senang hewan={dompet.hewan} ukuran={184} /></div>
          {kanan && <div className="ml-[-4px] [animation:hop_.5s_1.4s_ease-out_2]"><Celengan senang hewan={kanan.hewan} ukuran={88} /></div>}
        </div>
        <div aria-hidden className="relative mt-[-10px] h-[14px] w-[345px] max-w-full rounded-[7px] bg-wood shadow-[inset_0_-5px_0_var(--wood-dark)]" />
        <div className="mt-[32px]"><TeksAngka>{`−${rupiah(nominal)}`}</TeksAngka></div>
        {sisa && kategori && (
          <div className="mt-[20px] flex w-full max-w-[361px] items-center gap-[12px] rounded-[24px] bg-surface py-[12px] pr-[16px] pl-[12px] text-left">
            <span className="size-[52px] flex-none overflow-hidden rounded-[18px]"><IkonKategori nama={kategori.ikon} kotak ukuran={52} /></span>
            <div className="flex-1">
              <div className="flex justify-between gap-[12px] text-[14px] leading-[20px] font-bold"><span>{sisa.nominal < 0 ? `${kategori.nama} lewat` : `Sisa ${kategori.nama.toLowerCase()}`}</span><span className={sisa.nominal < 0 ? 'text-danger' : ''}>{rupiah(Math.abs(sisa.nominal))}</span></div>
              <div role="img" aria-label={`${sisa.persen} persen anggaran terpakai`} className="mt-[8px] h-[12px] rounded-[6px] bg-zone">
                <div className="h-[12px] rounded-[6px] bg-[#F0694C] shadow-[inset_0_-3px_0_#C9482F]" style={{ width: `${sisa.persen}%` }} />
              </div>
            </div>
          </div>
        )}
      </div>
      <div className="relative mx-auto flex w-full max-w-[480px] gap-[12px] px-[16px] pt-[12px] pb-[calc(12px+var(--bawah))]">
        <TombolTanahLiat type="button" onClick={onSelesai}>Selesai</TombolTanahLiat>
        <TombolTanahLiat type="button" kedua lebar={130} onClick={onFotoLagi}>Foto lagi</TombolTanahLiat>
      </div>
    </div>
  );
}
