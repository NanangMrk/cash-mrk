import { useEffect, useState, type ReactNode } from 'react';
import { pesanGalat, SesiBerakhir, type Panggil } from '../api.ts';
import { hariIni, namaTanggal, perHari, rupiah, uraikan, type Data, type Kategori, type Transaksi } from '../catatan.ts';
import { AngkaUtama } from '../komponen/AngkaUtama.tsx';
import { BarisTransaksi } from '../komponen/BarisTransaksi.tsx';
import { Rak } from '../komponen/Rak.tsx';
import { Celengan } from '../komponen/Celengan.tsx';
import { Ikon } from '../komponen/Ikon.tsx';
import { IkonKategori } from '../komponen/IkonKategori.tsx';
import { Kepala, LayarUtama } from '../komponen/LayarUtama.tsx';
import { Lembar, Panel } from '../komponen/Lembar.tsx';
import { BarisChip, ChipGambar } from '../komponen/Pilihan.tsx';
import { TombolNota } from '../komponen/TombolNota.tsx';
import { TombolTanahLiat } from '../komponen/TombolTanahLiat.tsx';
import { Kawung, Zone, ZoneJudul } from '../komponen/Zone.tsx';
import { bahanBulanIni, daftarBulan, hitungLaporan, namaBulan, rentang, WARNA, type BahanLaporan, type SaringLaporan } from '../laporan.ts';
import { useMinLebar } from '../lebar.ts';
import { Gagal } from './Anggota.tsx';
import { BarisRincian } from './Transaksi.tsx';

/** Bulan berjalan dari perangkat; bulan lain diminta ke server dan diminta lagi setiap datanya berubah. */
function useBahan(data: Data, bulan: string | undefined, panggil: Panggil) {
  const [ambil, setAmbil] = useState<BahanLaporan>();
  const [pesan, setPesan] = useState('');
  const [ulang, setUlang] = useState(0);
  const lama = bulan !== undefined && bulan !== data.periode.nama;
  useEffect(() => {
    if (!lama) return;
    let batal = false;
    setPesan('');
    panggil<BahanLaporan>(`laporan/${bulan}`).then((x) => { if (!batal) setAmbil(x); }, (e) => {
      if (!batal && !(e instanceof SesiBerakhir)) setPesan(pesanGalat(e));
    });
    return () => { batal = true; };
  }, [lama, bulan, data, panggil, ulang]);
  if (!lama) return { bahan: bahanBulanIni(data), pesan: '', onUlang: () => {} };
  return { bahan: ambil?.periode.nama === bulan ? ambil : undefined, pesan, onUlang: () => setUlang((n) => n + 1) };
}

const Batang = ({ k, jumlah, terbesar, urutan, terpilih, onClick }: { k: Kategori; jumlah: number; terbesar: number; urutan: number; terpilih: boolean; onClick: () => void }) => (
  <button
    type="button" onClick={onClick} aria-pressed={terpilih || undefined}
    className={`flex w-full flex-none items-center gap-[12px] text-left ${terpilih ? 'rounded-[17px] bg-zone shadow-[0_0_0_8px_var(--zone)]' : ''}`}
  >
    <span aria-hidden className="size-[50px] flex-none overflow-hidden rounded-[17px]"><IkonKategori nama={k.ikon} kotak ukuran={50} /></span>
    <span className="min-w-0 flex-1">
      <span className="flex justify-between gap-[12px] text-[14px] leading-[20px] font-bold"><span className="truncate">{k.nama}</span><span className="flex-none">{rupiah(jumlah)}</span></span>
      <span aria-hidden className={`mt-[6px] block h-[14px] rounded-[7px] ${terpilih ? 'bg-surface' : 'bg-zone'}`}>
        <span
          className="tumbuh block h-[14px] min-w-[14px] rounded-[7px]"
          style={{ width: `${Math.round((jumlah / terbesar) * 100)}%`, background: `var(--${WARNA[k.ikon]})`, boxShadow: `inset 0 -4px 0 var(--${WARNA[k.ikon]}-dark)`, animationDelay: `${urutan * 0.07}s` }}
        />
      </span>
    </span>
  </button>
);

/** Transaksi satu kategori, per hari. */
function IsiKategori({ data, isi, kini, onPilih }: { data: Data; isi: Transaksi[]; kini: string; onPilih: (t: Transaksi) => void }) {
  return (
    <div>
      {perHari({ ...data, transaksi: isi }, 'semua', '').map((h) => (
        <section key={h.tanggal} className="mb-[8px]">
          <h2 className="py-[4px] text-[14px] leading-[20px] font-bold text-muted">{namaTanggal(h.tanggal, kini)}</h2>
          {h.isi.map((t) => <BarisTransaksi key={t.id} t={t} data={data} onClick={() => onPilih(t)} />)}
        </section>
      ))}
      {!isi.length && <p className="text-[16px] leading-[24px] text-muted">Tidak ada pengeluaran di kategori ini.</p>}
    </div>
  );
}

const Kelompok = ({ judul, children }: { judul: string; children: ReactNode }) => (
  <div role="group" aria-label={judul}>
    <h3 className="mb-[6px] text-[14px] leading-[20px] font-bold text-muted">{judul}</h3>
    <BarisChip>{children}</BarisChip>
  </div>
);

function LembarSaring({ data, kini, saring, anggota, onSaring, onTutup }: {
  data: Data; kini: string; saring: SaringLaporan; anggota: string[]; onSaring: (s: SaringLaporan) => void; onTutup: () => void;
}) {
  const [isi, setIsi] = useState(saring);
  const bulan = isi.bulan ?? data.periode.nama;
  return (
    <Lembar judul="Mau lihat yang mana?" tombol="Lihat" onTutup={onTutup} onSetuju={async () => { onSaring(isi); onTutup(); }}>
      <Kelompok judul="Bulan">
        {daftarBulan(data).map((b) => <ChipGambar key={b} nama={namaBulan(b, kini)} terpilih={b === bulan} onClick={() => setIsi({ ...isi, bulan: b === data.periode.nama ? undefined : b })} />)}
      </Kelompok>
      <Kelompok judul="Dari dompet">
        <ChipGambar nama="Semua" terpilih={!isi.dompetId} onClick={() => setIsi({ ...isi, dompetId: undefined })} />
        {data.dompet.map((d) => <ChipGambar key={d.id} gambar={<Celengan hewan={d.hewan} ukuran={36} />} nama={d.nama} terpilih={d.id === isi.dompetId} onClick={() => setIsi({ ...isi, dompetId: d.id })} />)}
      </Kelompok>
      <Kelompok judul="Dicatat oleh">
        <ChipGambar nama="Semua" terpilih={!isi.oleh} onClick={() => setIsi({ ...isi, oleh: undefined })} />
        {anggota.map((n) => <ChipGambar key={n} nama={n} terpilih={n === isi.oleh} onClick={() => setIsi({ ...isi, oleh: n })} />)}
      </Kelompok>
    </Lembar>
  );
}

/** `kategoriId`: kategori yang sedang dibuka. */
export function LayarLaporan({ data, kini = hariIni(), saring, kategoriId, panggil, onSaring, onKategori, onBuka, onKembali, onLihatNota, onAnggaran }: {
  data: Data; kini?: string; saring: SaringLaporan; kategoriId?: string; panggil: Panggil; onSaring: (s: SaringLaporan) => void;
  onKategori: (id: string) => void; onBuka: (rute: string) => void; onKembali: () => void; onLihatNota?: (id: string) => void; onAnggaran: () => void;
}) {
  const { bahan, pesan, onUlang } = useBahan(data, saring.bulan, panggil);
  const [menyaring, setMenyaring] = useState(false);
  const [rincian, setRincian] = useState<Transaksi>();
  const lebar = useMinLebar(768);
  const berpanel = useMinLebar(1200);
  const cukupLebar = useMinLebar(360);
  const bulan = namaBulan(saring.bulan ?? data.periode.nama, kini);
  const h = bahan && hitungLaporan(bahan, saring, kini);
  const anggota = [...new Set([data.user.name, ...(saring.oleh ? [saring.oleh] : []), ...data.transaksi.map((t) => t.oleh), ...(bahan?.transaksi ?? []).map((t) => t.oleh)])].sort();
  const cari = (id: string) => data.kategori.find((k) => k.id === id);

  const periodeIni = h?.berjalan ? 'Bulan ini' : bulan;
  const banding = h?.banding;
  const selisih = banding?.selisih ?? 0;
  const label = !h ? (pesan ? 'Laporannya belum bisa dibuka' : 'Memuat laporan…') : selisih ? `Lebih ${selisih < 0 ? 'hemat' : 'boros'}` : `${periodeIni} keluar`;
  const angka = selisih ? Math.abs(selisih) : h?.total ?? 0;
  const keterangan = !h ? '' : selisih ? `dibanding ${rentang(banding!.mulai, banding!.selesai)}. ${periodeIni} keluar ${rupiah(h.total)}`
    : banding ? `Sama dengan ${rentang(banding.mulai, banding.selesai)}.` : 'Belum ada bulan sebelumnya untuk dibandingkan.';

  const tombolBulan = (
    <button type="button" aria-haspopup="dialog" aria-label={`${bulan}, ganti bulan atau saring`} onClick={() => setMenyaring(true)} className="flex h-[48px] flex-none items-center gap-[4px] text-[16px] font-bold text-primary">
      {bulan}
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="flex-none"><path d="M6 9l6 6 6-6" /></svg>
    </button>
  );
  const disaring = [data.dompet.find((d) => d.id === saring.dompetId)?.nama, saring.oleh].filter(Boolean).join(' · ');
  const isi = (
    <>
      {disaring && (
        <button type="button" aria-label={`Hapus saringan ${disaring}`} onClick={() => onSaring({ bulan: saring.bulan })} className="flex h-[48px] max-w-full flex-none items-center gap-[8px] self-start rounded-[24px] bg-zone px-[16px] text-[14px] font-bold text-primary">
          <span className="truncate">Hanya {disaring}</span><Ikon nama="tutup" ukuran={18} />
        </button>
      )}
      {pesan && <Gagal pesan={pesan} onUlang={onUlang} />}
      {!h && !pesan && [0, 1, 2].map((i) => <div key={i} aria-hidden className="h-[50px] flex-none rounded-[17px] bg-line" />)}
      {h?.kategori.map(({ id, jumlah }, i) => cari(id) && (
        <Batang key={id} k={cari(id)!} jumlah={jumlah} terbesar={h.kategori[0].jumlah} urutan={i} terpilih={id === kategoriId} onClick={() => onKategori(id)} />
      ))}
      {h && !h.kategori.length && <p className="text-[16px] leading-[24px] text-muted">{disaring ? 'Tidak ada pengeluaran yang cocok.' : `Belum ada pengeluaran ${h.berjalan ? 'bulan ini' : `di ${bulan}`}.`}</p>}
    </>
  );

  const terbuka = kategoriId ? cari(kategoriId) : undefined;
  const isiKategori = h?.isi.filter((t) => t.kategoriId === kategoriId) ?? [];
  const jumlahKategori = `${rupiah(isiKategori.reduce((n, t) => n + t.nominal, 0))} · ${[bulan, disaring].filter(Boolean).join(' · ')}`;
  // Yang lebih dari 90 hari tidak ada di perangkat, jadi hanya bisa dilihat di sini.
  const daftar = <IsiKategori data={data} isi={isiKategori} kini={kini} onPilih={(t) => (data.transaksi.some((x) => x.id === t.id) ? onBuka(`transaksi/${t.id}`) : setRincian(t))} />;
  const lembar = (
    <>
      {menyaring && <LembarSaring data={data} kini={kini} saring={saring} anggota={anggota} onSaring={onSaring} onTutup={() => setMenyaring(false)} />}
      {rincian && (
        <Lembar judul={uraikan(rincian, data).nominal} onTutup={() => setRincian(undefined)}>
          <BarisRincian t={rincian} data={data} kini={kini} />
          <TombolNota notaId={rincian.notaId} onLihat={onLihatNota} />
          <p className="text-[14px] leading-[20px] text-muted">Catatan lebih dari 90 hari yang lalu hanya bisa dilihat.</p>
        </Lembar>
      )}
    </>
  );

  if (lebar) {
    const Wadah = berpanel ? Panel : Lembar;
    return (
      <main className="px-[32px] pt-[calc(28px+var(--atas))] pb-[28px]">
        <div className="mx-auto flex max-w-[720px] items-start gap-[24px] lg:max-w-[1120px]">
          <div className="flex min-w-0 flex-1 flex-col gap-[24px]">
            <section className="relative flex flex-wrap items-end justify-between gap-x-[4px] gap-y-[16px] rounded-[40px] bg-zone px-[36px] pt-[20px] pb-[28px]">
              <div className="absolute inset-0 overflow-hidden rounded-[40px]"><Kawung /></div>
              <div className="relative flex w-full items-center justify-between"><h1 className="text-[20px] leading-[28px] font-bold">Laporan</h1>{tombolBulan}</div>
              <div className="relative min-w-0">
                <div className="text-[16px] leading-[24px] font-bold text-muted">{label}</div>
                {h && <AngkaUtama besar nilai={angka} />}
                <p className="mt-[8px] text-[16px] leading-[24px] font-semibold text-muted">{keterangan}</p>
              </div>
              <div className="relative ml-auto flex-none"><Rak senang={selisih < 0} ukuran={96} lebar={140} /></div>
            </section>
            <section>
              <h2 className="mb-[8px] text-[18px] leading-[26px] font-bold">Uangnya ke mana?</h2>
              <div className="flex flex-col gap-[20px] rounded-[28px] border-[1.5px] border-line bg-surface p-[20px]">{isi}</div>
            </section>
            <div className="flex"><TombolTanahLiat type="button" rendah lebar={200} onClick={onAnggaran}>{data.user.role === 'admin' ? 'Atur' : 'Lihat'} anggaran</TombolTanahLiat></div>
          </div>
          {terbuka && h && <Wadah key={terbuka.id} judul={terbuka.nama} onTutup={onKembali}><p className="text-[14px] leading-[20px] font-semibold text-muted">{jumlahKategori}</p>{daftar}</Wadah>}
        </div>
        {lembar}
      </main>
    );
  }

  if (terbuka) return (
    <div className="flex min-h-dvh flex-col">
      <ZoneJudul judul={terbuka.nama} onKembali={onKembali}>{h ? jumlahKategori : label}</ZoneJudul>
      <div className="mx-auto w-full max-w-[480px] flex-1 px-[16px] pt-[16px] pb-[calc(12px+var(--bawah))]">{pesan ? <Gagal pesan={pesan} onUlang={onUlang} /> : h && daftar}</div>
      {lembar}
    </div>
  );

  // Celengan mengecil supaya tidak tertutup angka yang panjang.
  const panjang = rupiah(angka).length > 9 || !cukupLebar;
  return (
    <LayarUtama tab="laporan">
      <Zone tinggi={260}>
        <Kepala judul="Laporan">{tombolBulan}</Kepala>
        <div className="relative h-[204px] px-[16px] pt-[4px]">
          <div className="text-[14px] leading-[20px] font-semibold text-muted">{label}</div>
          {h && <AngkaUtama nilai={angka} />}
          <p className="mt-[6px] w-[176px] text-[14px] leading-[20px] font-semibold text-muted">{keterangan}</p>
          <div className="absolute right-[16px] bottom-[18px]"><Rak senang={selisih < 0} ukuran={panjang ? 88 : 120} lebar={panjang ? 130 : 158} /></div>
        </div>
      </Zone>
      <div tabIndex={0} role="region" aria-label="Pengeluaran per kategori" className="min-h-0 flex-1 overflow-y-auto [scrollbar-width:none] -outline-offset-2">
        <div className="mx-auto flex max-w-[480px] flex-col gap-[13px] px-[16px] pt-[16px] pb-[16px]">
          <h2 className="text-[16px] leading-[24px] font-bold">Uangnya ke mana?</h2>
          {isi}
        </div>
      </div>
      <div className="mx-auto flex w-full max-w-[480px] flex-none px-[16px] pt-[10px] pb-[14px]"><TombolTanahLiat type="button" onClick={onAnggaran}>{data.user.role === 'admin' ? 'Atur' : 'Lihat'} anggaran</TombolTanahLiat></div>
      {lembar}
    </LayarUtama>
  );
}
