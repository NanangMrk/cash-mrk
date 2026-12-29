import { useState } from 'react';
import type { Panggil } from '../api.ts';
import { berikutnya, geserHari, menunggu, teksJatuh, teksSetiap, uraikanJadwal, type Jadwal, type JatuhTempo, type Setiap } from '../berulang.ts';
import { hariIni, tanggalPendek, type Arah, type Data } from '../catatan.ts';
import { Isian, Label } from '../komponen/Formulir.tsx';
import { IkonKategori } from '../komponen/IkonKategori.tsx';
import { IsianRupiah } from '../komponen/IsianRupiah.tsx';
import { BarisMenu, Kartu } from '../komponen/Kartu.tsx';
import { Lembar } from '../komponen/Lembar.tsx';
import { Segmen } from '../komponen/Pilihan.tsx';
import { TombolTanahLiat } from '../komponen/TombolTanahLiat.tsx';
import { ZoneJudul } from '../komponen/Zone.tsx';
import { uuid } from '../uuid.ts';
import { ChipDompet } from './FormCatatan.tsx';
import { ChipTanggal, lengkap, PilihKategori, pilihanAwal, type Isi } from './Ketik.tsx';

const gambar = (j: Jadwal, data: Data) => { const k = uraikanJadwal(j, data).kategori; return k && <IkonKategori nama={k.ikon} kotak />; };

export function LayarBerulang({ data, kini = hariIni(), panggil, onSegar, onKembali, onKonfirmasi }: {
  data: Data; kini?: string; panggil: Panggil; onSegar: () => Promise<void>; onKembali: () => void; onKonfirmasi: (x: JatuhTempo) => void;
}) {
  const [ubah, setUbah] = useState<Jadwal | 'baru'>();
  const admin = data.user.role === 'admin';
  const tunggu = menunggu(data, kini);
  const jadwal = (data.berulang ?? []).map((j) => ({ j, tanggal: berikutnya(j, data, kini) })).sort((a, b) => a.tanggal.localeCompare(b.tanggal));
  return (
    <div className="flex min-h-dvh flex-col">
      <ZoneJudul judul="Apa yang rutin?" onKembali={onKembali}>Tagihan dan gaji yang berulang. Saldo baru berubah setelah kamu mencatatnya.</ZoneJudul>
      <div className="mx-auto flex w-full max-w-[480px] flex-1 flex-col gap-[12px] px-[16px] pt-[24px] pb-[12px]">
        {tunggu.length > 0 && (
          <>
            <h2 className="text-[16px] leading-[24px] font-bold">Menunggu konfirmasi</h2>
            <Kartu>
              {tunggu.map((x) => {
                const u = uraikanJadwal(x.jadwal, data);
                return <BarisMenu key={`${x.jadwal.id}/${x.tanggal}`} gambar={gambar(x.jadwal, data)} judul={`${u.judul}, ${teksJatuh(x.tanggal, kini)}`} keterangan={u.uang} onClick={() => onKonfirmasi(x)} />;
              })}
            </Kartu>
          </>
        )}
        {jadwal.length > 0 && (
          <>
            <h2 className={`text-[16px] leading-[24px] font-bold ${tunggu.length ? 'mt-[12px]' : ''}`}>Jadwal</h2>
            <Kartu>
              {jadwal.map(({ j, tanggal }) => {
                const u = uraikanJadwal(j, data);
                return <BarisMenu key={j.id} gambar={gambar(j, data)} judul={u.judul} keterangan={`${u.uang}\nJatuh tempo ${tanggalPendek(tanggal)}, tiap ${j.setiap}`} onClick={admin ? () => setUbah(j) : undefined} />;
              })}
            </Kartu>
          </>
        )}
        {!jadwal.length && <p className="text-[16px] leading-[24px] text-muted">Belum ada jadwal.{admin && ' Mulai dari tagihan yang datang tiap bulan, misalnya internet.'}</p>}
        {admin
          ? <div className="sticky bottom-0 mt-auto flex bg-bg pt-[12px] pb-(--bawah)"><TombolTanahLiat type="button" onClick={() => setUbah('baru')}>Tambah jadwal</TombolTanahLiat></div>
          : <p className="text-[14px] leading-[20px] text-muted">Jadwal diatur oleh admin. Semua anggota bisa mencatat yang jatuh tempo.</p>}
      </div>
      {ubah && <LembarJadwal data={data} kini={kini} lama={ubah === 'baru' ? undefined : ubah} panggil={panggil} onTutup={() => setUbah(undefined)} onTersimpan={async () => { await onSegar(); setUbah(undefined); }} />}
    </div>
  );
}

const SETIAP: [Setiap, string][] = [['minggu', 'Mingguan'], ['bulan', 'Bulanan'], ['tahun', 'Tahunan']];

function LembarJadwal({ data, kini, lama, panggil, onTutup, onTersimpan }: {
  data: Data; kini: string; lama?: Jadwal; panggil: Panggil; onTutup: () => void; onTersimpan: () => Promise<void>;
}) {
  const [tanggalAwal] = useState(() => (lama ? berikutnya(lama, data, kini) : kini));
  const [isi, setIsi] = useState<Isi>(() => (lama
    ? { ...lama, nominal: String(lama.nominal), tanggal: tanggalAwal }
    : { id: uuid(), jenis: 'keluar', nominal: '', tanggal: kini, catatan: '', ...pilihanAwal(data, 'keluar'), kategoriId: undefined }));
  const [setiap, setSetiap] = useState<Setiap>(lama?.setiap ?? 'bulan');
  const [hapus, setHapus] = useState(false);
  const ubah = (x: Partial<Isi>) => setIsi((y) => ({ ...y, ...x }));
  // Selama jadwalnya tidak diganti, hitungannya tetap dari jatuh tempo pertama: tanggal 31 tidak berubah menjadi 28.
  const mulai = lama && isi.tanggal === tanggalAwal && setiap === lama.setiap ? lama.mulai : isi.tanggal;

  if (hapus && lama) return (
    <Lembar key="hapus" judul={`Hapus jadwal ${uraikanJadwal(lama, data).judul}?`} tombol="Hapus" bahaya onTutup={onTutup} onSetuju={async () => { await panggil(`berulang/${lama.id}/hapus`, {}); await onTersimpan(); }}>
      <p className="text-[16px] leading-[24px]">Tidak diingatkan lagi, dan yang masih menunggu konfirmasi ikut hilang. Yang sudah dicatat tetap ada.</p>
    </Lembar>
  );
  return (
    <Lembar
      judul={lama ? `Ubah ${uraikanJadwal(lama, data).judul}` : 'Jadwal baru'} tombol="Simpan" mati={!lengkap(isi)} onTutup={onTutup}
      onSetuju={async () => {
        const { jenis, dompetId, kategoriId, catatan } = isi;
        await panggil(`berulang/${isi.id}`, { jenis, nominal: Number(isi.nominal), dompetId, kategoriId, catatan, setiap, mulai });
        await onTersimpan();
      }}
    >
      <Segmen pilihan={[['keluar', 'Uang keluar'], ['masuk', 'Uang masuk']]} nilai={isi.jenis as Arah} onPilih={(jenis) => { if (jenis !== isi.jenis) ubah({ jenis, kategoriId: undefined }); }} />
      <Label htmlFor="nama-jadwal">Nama (boleh kosong)</Label>
      <Isian id="nama-jadwal" autoCapitalize="sentences" autoComplete="off" maxLength={100} placeholder="Contoh: Internet rumah" value={isi.catatan} onChange={(e) => ubah({ catatan: e.target.value })} className="-mt-[4px]" />
      <Label htmlFor="nominal-jadwal">Nominal</Label>
      <IsianRupiah id="nominal-jadwal" nilai={isi.nominal} onUbah={(nominal) => ubah({ nominal })} className="-mt-[4px]" />
      <p className="-mt-[4px] text-[14px] leading-[20px] text-muted">Kalau berubah-ubah, isi perkiraannya. Bisa diganti saat mencatat.</p>
      <h3 className="text-[14px] leading-[20px] font-bold">Untuk apa?</h3>
      <PilihKategori isi={isi} ubah={ubah} data={data} rapat />
      <div className="flex"><ChipDompet label="Dompet" data={data} nilai={isi.dompetId} onPilih={(dompetId) => ubah({ dompetId })} /></div>
      <h3 className="text-[14px] leading-[20px] font-bold">Jatuh tempo berikutnya</h3>
      <Segmen pilihan={SETIAP} nilai={setiap} onPilih={setSetiap} />
      <div className="flex"><ChipTanggal nilai={isi.tanggal} kini={kini} min={geserHari(kini, -31)} max={geserHari(kini, 731)} onUbah={(tanggal) => ubah({ tanggal })} /></div>
      <p aria-live="polite" className="-mt-[4px] text-[14px] leading-[20px] text-muted">
        {teksSetiap({ setiap, mulai })}{setiap === 'bulan' && Number(mulai.slice(8)) > 28 ? '. Di bulan yang lebih pendek, jatuh di hari terakhir' : ''}{setiap === 'tahun' && `, mulai ${isi.tanggal.slice(0, 4)}`}. HP mengingatkan sekitar jam 08.00.
      </p>
      {lama && <button type="button" onClick={() => setHapus(true)} className="h-[48px] text-[16px] font-bold text-danger">Hapus jadwal</button>}
    </Lembar>
  );
}

/** Mencatat satu jatuh tempo. Nominal, dompet, dan tanggalnya bisa diganti dulu. */
export function LembarKonfirmasi({ x: { jadwal, tanggal }, data, kini = hariIni(), onCatat, onLewati, onTutup }: {
  x: JatuhTempo; data: Data; kini?: string; onCatat: (isi: Isi) => Promise<void>; onLewati: () => Promise<void>; onTutup: () => void;
}) {
  const u = uraikanJadwal(jadwal, data);
  const [isi, setIsi] = useState<Isi>(() => ({
    id: uuid(), jenis: jadwal.jenis, nominal: String(jadwal.nominal), catatan: jadwal.catatan, tanggal: tanggal < kini ? tanggal : kini, berulangId: jadwal.id, jatuhTempo: tanggal,
    dompetId: data.dompet.find((d) => d.id === jadwal.dompetId && !d.arsip)?.id, kategoriId: u.kategori?.arsip ? undefined : jadwal.kategoriId,
  }));
  const [lewati, setLewati] = useState(false);
  const ubah = (y: Partial<Isi>) => setIsi((z) => ({ ...z, ...y }));
  const kapan = teksJatuh(tanggal, kini);
  if (lewati) return (
    <Lembar key="lewati" judul={`Lewati ${u.judul}, ${kapan}?`} tombol="Lewati" onTutup={onTutup} onSetuju={onLewati}>
      <p className="text-[16px] leading-[24px]">Hanya untuk kali ini, dan berlaku untuk sekeluarga. Saldo tidak berubah, jatuh tempo berikutnya tetap diingatkan.</p>
    </Lembar>
  );
  return (
    <Lembar judul={`${u.judul}, ${kapan}`} tombol="Catat" mati={!lengkap(isi)} onTutup={onTutup} onSetuju={() => onCatat(isi)}>
      <Label htmlFor="nominal-konfirmasi">{jadwal.jenis === 'masuk' ? 'Yang masuk' : 'Yang dibayar'}</Label>
      <IsianRupiah id="nominal-konfirmasi" nilai={isi.nominal} onUbah={(nominal) => ubah({ nominal })} className="-mt-[4px]" />
      {u.kategori?.arsip && <PilihKategori isi={isi} ubah={ubah} data={data} rapat />}
      <div className="flex gap-[12px]">
        <ChipDompet label="Dompet" data={data} nilai={isi.dompetId} onPilih={(dompetId) => ubah({ dompetId })} />
        <ChipTanggal nilai={isi.tanggal} kini={kini} onUbah={(t) => ubah({ tanggal: t })} />
      </div>
      <button type="button" onClick={() => setLewati(true)} className="h-[48px] text-[16px] font-bold text-primary">Lewati kali ini</button>
    </Lembar>
  );
}
