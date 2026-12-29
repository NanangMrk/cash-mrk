import { useState } from 'react';
import { pesanGalat, SesiBerakhir, type Panggil } from '../api.ts';
import { rupiah, type Data } from '../catatan.ts';
import { Celengan, HEWAN, type Hewan } from '../komponen/Celengan.tsx';
import { Isian, Label, LayarFormulir, Peringatan } from '../komponen/Formulir.tsx';
import { IsianRupiah } from '../komponen/IsianRupiah.tsx';
import { BarisMenu, Kartu } from '../komponen/Kartu.tsx';
import { Lembar } from '../komponen/Lembar.tsx';
import { KartuPilih, Kisi } from '../komponen/Pilihan.tsx';
import { TombolTanahLiat } from '../komponen/TombolTanahLiat.tsx';
import { ZoneJudul } from '../komponen/Zone.tsx';

export function LayarDompet({ data, onBuka, onKembali }: { data: Data; onBuka: (rute: string) => void; onKembali: () => void }) {
  const admin = data.user.role === 'admin';
  const baris = (arsip: boolean) => data.dompet.filter((d) => d.arsip === arsip).map((d) => {
    const isi = { judul: d.nama, keterangan: rupiah(d.saldo), gambar: <Celengan hewan={d.hewan} ukuran={48} /> };
    return <BarisMenu key={d.id} {...isi} onClick={admin ? () => onBuka(`dompet/${d.id}`) : undefined} />;
  });
  const arsip = baris(true);
  return (
    <div className="flex min-h-dvh flex-col">
      <ZoneJudul judul="Uangnya disimpan di mana?" onKembali={onKembali} />
      <div className="mx-auto flex w-full max-w-[480px] flex-1 flex-col gap-[12px] px-[16px] pt-[24px]">
        <Kartu>{baris(false)}</Kartu>
        {admin && arsip.length > 0 && <><h2 className="mt-[8px] text-[14px] leading-[20px] font-bold">Diarsipkan</h2><Kartu>{arsip}</Kartu></>}
        {admin
          ? <div className="sticky bottom-0 mt-auto flex bg-bg pt-[12px] pb-[calc(12px+var(--bawah))]"><TombolTanahLiat type="button" onClick={() => onBuka('dompet/baru')}>Tambah dompet</TombolTanahLiat></div>
          : <p className="text-[14px] leading-[20px] text-muted">Dompet diatur oleh admin.</p>}
      </div>
    </div>
  );
}

/** `id` "baru" untuk membuat dompet. */
export function LayarUbahDompet({ id, data, panggil, onSegar, onKembali }: {
  id: string; data: Data; panggil: Panggil; onSegar: () => Promise<void>; onKembali: () => void;
}) {
  const d = data.dompet.find((x) => x.id === id);
  const [nama, setNama] = useState(d?.nama ?? '');
  const [hewan, setHewan] = useState<Hewan>(d?.hewan ?? HEWAN[data.dompet.length % HEWAN.length]);
  const [saldoAwal, setSaldoAwal] = useState(d?.saldoAwal ? String(d.saldoAwal) : '');
  const [asli, setAsli] = useState('');
  const [lembar, setLembar] = useState<'sesuaikan' | 'arsip'>();
  const [pesan, setPesan] = useState('');
  const [sibuk, setSibuk] = useState(false);
  const tutup = () => { setLembar(undefined); setAsli(''); };

  async function simpan() {
    setSibuk(true);
    setPesan('');
    try {
      await panggil(d ? `dompet/${d.id}` : 'dompet', { nama, hewan, saldoAwal: Number(saldoAwal) });
      await onSegar();
      onKembali();
    } catch (e) {
      if (!(e instanceof SesiBerakhir)) setPesan(pesanGalat(e));
      setSibuk(false);
    }
  }

  return (
    <>
    <LayarFormulir
      tombol={sibuk ? 'Sebentar…' : 'Simpan'} mati={sibuk} onKirim={simpan}
      zone={<ZoneJudul judul={d?.nama ?? 'Dompet baru'} onKembali={onKembali}>{d && `Isinya ${rupiah(d.saldo)}${d.arsip ? ' · Diarsipkan' : ''}`}</ZoneJudul>}
    >
      <Label htmlFor="nama">Nama</Label>
      <Isian id="nama" autoCapitalize="words" autoComplete="off" maxLength={20} value={nama} onChange={(e) => setNama(e.target.value)} />
      <h2 className="mt-[8px] text-[14px] leading-[20px] font-bold">Celengan</h2>
      <Kisi>{HEWAN.map((h) => <KartuPilih key={h} gambar={<Celengan hewan={h} ukuran={56} />} nama={h[0].toUpperCase() + h.slice(1)} terpilih={h === hewan} onClick={() => setHewan(h)} />)}</Kisi>
      <Label htmlFor="saldo-awal" className="mt-[8px]">Saldo awal</Label>
      <IsianRupiah id="saldo-awal" nilai={saldoAwal} onUbah={setSaldoAwal} />
      <p className="text-[14px] leading-[20px] text-muted">Isi dompet sebelum catatan pertama di aplikasi ini.</p>
      {d && (
        <div className="mt-[8px]">
          <Kartu>
            <BarisMenu judul="Sesuaikan saldo" keterangan="Kalau berbeda dengan uang aslinya" onClick={() => setLembar('sesuaikan')} />
            <BarisMenu judul={d.arsip ? 'Pakai lagi' : 'Arsipkan'} keterangan={d.arsip ? undefined : 'Kalau sudah tidak dipakai'} onClick={() => setLembar('arsip')} />
          </Kartu>
        </div>
      )}
      {pesan && <Peringatan>{pesan}</Peringatan>}
    </LayarFormulir>
      {d && lembar === 'sesuaikan' && (
        <Lembar
          judul={`Uang asli di ${d.nama} berapa?`} tombol="Sesuaikan" mati={!asli} onTutup={tutup}
          onSetuju={async () => { await panggil(`dompet/${d.id}/sesuaikan`, { saldo: Number(asli) }); await onSegar(); tutup(); }}
        >
          <Label htmlFor="asli">Uang asli sekarang</Label>
          <IsianRupiah id="asli" nilai={asli} onUbah={setAsli} />
          <p className="text-[14px] leading-[20px] text-muted">
            Di aplikasi: {rupiah(d.saldo)}. {asli && Number(asli) !== d.saldo ? `Selisih ${rupiah(Math.abs(Number(asli) - d.saldo))} dicatat, tetapi tidak dihitung sebagai uang masuk atau keluar.` : ''}
          </p>
        </Lembar>
      )}
      {d && lembar === 'arsip' && (
        <Lembar
          judul={d.arsip ? `Pakai ${d.nama} lagi?` : `Arsipkan ${d.nama}?`} tombol={d.arsip ? 'Pakai lagi' : 'Arsipkan'} bahaya={!d.arsip} onTutup={tutup}
          onSetuju={async () => { await panggil(`dompet/${d.id}/arsip`, { arsip: !d.arsip }); await onSegar(); tutup(); }}
        >
          <p className="text-[16px] leading-[24px]">{d.arsip ? 'Dompet ini muncul lagi di Beranda dan saat mencatat.' : 'Tidak muncul lagi di Beranda dan saat mencatat. Catatan lamanya tetap ada.'}</p>
        </Lembar>
      )}
    </>
  );
}
