import { useState } from 'react';
import type { Panggil } from '../api.ts';
import type { Arah, Data, Kategori } from '../catatan.ts';
import { Isian, Label } from '../komponen/Formulir.tsx';
import { IkonKategori, NAMA_IKON, type NamaIkon } from '../komponen/IkonKategori.tsx';
import { BarisMenu, Kartu } from '../komponen/Kartu.tsx';
import { Lembar } from '../komponen/Lembar.tsx';
import { Segmen } from '../komponen/Pilihan.tsx';
import { TombolTanahLiat } from '../komponen/TombolTanahLiat.tsx';
import { ZoneJudul } from '../komponen/Zone.tsx';

/** Membuat kategori baru, atau mengubah `lama`. */
export function LembarKategori({ jenis, lama, panggil, onTutup, onArsip, onTersimpan }: {
  jenis: Arah; lama?: Kategori; panggil: Panggil; onTutup: () => void; onArsip?: () => void; onTersimpan: (id: string) => Promise<void>;
}) {
  const [nama, setNama] = useState(lama?.nama ?? '');
  const [ikon, setIkon] = useState<NamaIkon | undefined>(lama?.ikon);
  return (
    <Lembar
      judul={lama ? `Ubah ${lama.nama}` : `Kategori uang ${jenis} baru`} tombol="Simpan" onTutup={onTutup}
      onSetuju={async () => {
        const { id } = await panggil<{ id?: string }>(lama ? `kategori/${lama.id}` : 'kategori', { nama, ikon, jenis });
        await onTersimpan(lama?.id ?? id!);
      }}
    >
      <Label htmlFor="nama-kategori">Nama</Label>
      <Isian id="nama-kategori" autoCapitalize="sentences" autoComplete="off" maxLength={24} value={nama} onChange={(e) => setNama(e.target.value)} className="-mt-[4px]" />
      <fieldset>
        <legend className="mb-[8px] text-[14px] leading-[20px] font-bold">Gambar</legend>
        <div className="grid grid-cols-5 gap-[8px]">
          {NAMA_IKON.map((n) => (
            <button
              key={n} type="button" aria-label={n.replaceAll('-', ' ')} aria-pressed={n === ikon} onClick={() => setIkon(n)}
              className={`flex h-[60px] items-center justify-center rounded-[20px] border-2 ${n === ikon ? 'border-primary bg-zone' : 'border-line bg-surface'}`}
            >
              <IkonKategori nama={n} />
            </button>
          ))}
        </div>
      </fieldset>
      {onArsip && <button type="button" onClick={onArsip} className="h-[48px] text-[16px] font-bold text-danger">Arsipkan kategori ini</button>}
    </Lembar>
  );
}

export function LayarKategori({ data, panggil, onSegar, onKembali }: { data: Data; panggil: Panggil; onSegar: () => Promise<void>; onKembali: () => void }) {
  const [jenis, setJenis] = useState<Arah>('keluar');
  const [lembar, setLembar] = useState<'baru' | Kategori>();
  const [arsipkan, setArsipkan] = useState<Kategori>();
  const admin = data.user.role === 'admin';
  const tutup = () => { setLembar(undefined); setArsipkan(undefined); };
  const isi = data.kategori.filter((k) => k.jenis === jenis);
  const aktif = isi.filter((k) => !k.arsip);
  const arsip = isi.filter((k) => k.arsip);
  return (
    <div className="flex min-h-dvh flex-col">
      <ZoneJudul judul="Kategori" onKembali={onKembali}>
        <div className="mt-[8px]"><Segmen pilihan={[['keluar', 'Uang keluar'], ['masuk', 'Uang masuk']]} nilai={jenis} onPilih={setJenis} /></div>
      </ZoneJudul>
      <div className="mx-auto flex w-full max-w-[480px] flex-1 flex-col gap-[12px] px-[16px] pt-[24px]">
        <Kartu>
          {aktif.map((k) => <BarisMenu key={k.id} gambar={<IkonKategori nama={k.ikon} />} judul={k.nama} onClick={admin ? () => setLembar(k) : undefined} />)}
        </Kartu>
        {admin && arsip.length > 0 && (
          <>
            <h2 className="mt-[8px] text-[14px] leading-[20px] font-bold">Diarsipkan</h2>
            <Kartu>{arsip.map((k) => <BarisMenu key={k.id} gambar={<IkonKategori nama={k.ikon} />} judul={k.nama} keterangan="Ketuk untuk memakai lagi" onClick={() => setArsipkan(k)} />)}</Kartu>
          </>
        )}
        <div className="sticky bottom-0 mt-auto flex bg-bg pt-[12px] pb-[calc(12px+var(--bawah))]">
          <TombolTanahLiat type="button" onClick={() => setLembar('baru')}>Tambah kategori</TombolTanahLiat>
        </div>
      </div>
      {lembar && !arsipkan && (
        <LembarKategori
          jenis={jenis} lama={lembar === 'baru' ? undefined : lembar} panggil={panggil} onTutup={tutup}
          onArsip={lembar === 'baru' ? undefined : () => setArsipkan(lembar)}
          onTersimpan={async () => { await onSegar(); tutup(); }}
        />
      )}
      {arsipkan && (
        <Lembar
          judul={arsipkan.arsip ? `Pakai ${arsipkan.nama} lagi?` : `Arsipkan ${arsipkan.nama}?`} tombol={arsipkan.arsip ? 'Pakai lagi' : 'Arsipkan'}
          bahaya={!arsipkan.arsip} onTutup={tutup}
          onSetuju={async () => { await panggil(`kategori/${arsipkan.id}/arsip`, { arsip: !arsipkan.arsip }); await onSegar(); tutup(); }}
        >
          <p className="text-[16px] leading-[24px]">{arsipkan.arsip ? 'Kategori ini muncul lagi saat mencatat.' : 'Tidak muncul lagi saat mencatat. Catatan lama tetap ada.'}</p>
        </Lembar>
      )}
    </div>
  );
}
