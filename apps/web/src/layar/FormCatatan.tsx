import { useState } from 'react';
import type { Panggil } from '../api.ts';
import { hariIni, type Arah, type Data, type Transaksi } from '../catatan.ts';
import { Celengan } from '../komponen/Celengan.tsx';
import { Isian, Label, Peringatan } from '../komponen/Formulir.tsx';
import { IsianRupiah } from '../komponen/IsianRupiah.tsx';
import { Lembar } from '../komponen/Lembar.tsx';
import { gayaChip, Segmen } from '../komponen/Pilihan.tsx';
import { TombolNota } from '../komponen/TombolNota.tsx';
import { LembarKategori } from './Kategori.tsx';
import { ChipTanggal, fokusChip, isiBaru, isiLama, JENIS, lengkap, PilihKategori, pilihanAwal, type Isi, type Simpan } from './Ketik.tsx';

export function ChipDompet({ label, data, nilai, kecuali, onPilih }: { label: string; data: Data; nilai?: string; kecuali?: string; onPilih: (id: string) => void }) {
  const dompet = data.dompet.find((d) => d.id === nilai);
  return (
    <label className={`${gayaChip} ${fokusChip} min-w-0 px-[10px]`}>
      {dompet && <Celengan hewan={dompet.hewan} ukuran={34} />}
      <span aria-hidden className="truncate">{dompet?.nama ?? 'Pilih dompet'}</span>
      <select aria-label={label} value={nilai ?? ''} onChange={(e) => onPilih(e.target.value)} className="absolute inset-0 size-full cursor-pointer text-ink opacity-0">
        <option value="" disabled>Pilih dompet</option>
        {data.dompet.filter((d) => (!d.arsip || d.id === nilai) && d.id !== kecuali).map((d) => <option key={d.id} value={d.id}>{d.nama}</option>)}
      </select>
    </label>
  );
}

/** Mencatat atau mengubah `lama` di layar lebar: dua langkah digabung, nominal diketik di paling atas. */
export function FormCatatan({ wadah: Wadah = Lembar, lama, awal, data, kini = hariIni(), panggil, onSimpan, onSegar, onTutup, onHapus, onTersimpan, onLihatNota }: {
  wadah?: typeof Lembar; lama?: Transaksi; awal?: Partial<Isi>; data: Data; kini?: string; panggil: Panggil; onSimpan: Simpan;
  onSegar: () => Promise<void>; onTutup: () => void; onHapus?: () => void; onTersimpan: (id: string) => void; onLihatNota?: (id: string) => void;
}) {
  const [isi, setIsi] = useState<Isi>(() => ({ ...(lama ? isiLama(lama) : isiBaru(data)), ...awal }));
  const [kategoriBaru, setKategoriBaru] = useState(false);
  const ubah = (x: Partial<Isi>) => setIsi((y) => ({ ...y, ...x }));
  const pindah = isi.jenis === 'pindah';
  return (
    <>
      <Wadah
        judul={lama ? 'Ubah catatan' : 'Catat transaksi'} tombol="Simpan" mati={!lengkap(isi)} onTutup={onTutup}
        onSetuju={async () => { await onSimpan(isi, !!lama); onTersimpan(isi.id); }}
      >
        {lama?.ditolak && <Peringatan>{lama.ditolak}</Peringatan>}
        <IsianRupiah
          id="nominal" aria-label="Nominal" autoFocus={!lama} nilai={isi.nominal} onUbah={(nominal) => ubah({ nominal })}
          style={{ height: 64, borderRadius: 32, fontSize: 34, fontWeight: 800, letterSpacing: '-0.035em', color: isi.jenis === 'masuk' ? 'var(--primary)' : undefined }}
        />
        <Segmen pilihan={JENIS} nilai={isi.jenis} onPilih={(j) => { if (j !== isi.jenis) ubah({ jenis: j, ...pilihanAwal(data, j) }); }} />
        {pindah ? (
          <div className="flex items-center gap-[8px]">
            <ChipDompet label="Dari dompet" data={data} nilai={isi.dompetId} onPilih={(id) => ubah({ dompetId: id, ...(id === isi.dompetTujuanId && { dompetTujuanId: undefined }) })} />
            <span className="text-[14px] font-bold text-muted">ke</span>
            <ChipDompet label="Ke dompet" data={data} nilai={isi.dompetTujuanId} kecuali={isi.dompetId} onPilih={(id) => ubah({ dompetTujuanId: id })} />
          </div>
        ) : (
          <>
            <div className="-my-[8px] flex items-center justify-between">
              <h3 className="text-[14px] leading-[20px] font-bold">Untuk apa?</h3>
              <button type="button" onClick={() => setKategoriBaru(true)} className="-mr-[12px] h-[48px] px-[12px] text-[14px] font-bold text-primary">+ Kategori baru</button>
            </div>
            <PilihKategori isi={isi} ubah={ubah} data={data} rapat />
          </>
        )}
        <div className="flex gap-[12px]">
          {!pindah && <ChipDompet label="Dompet" data={data} nilai={isi.dompetId} onPilih={(id) => ubah({ dompetId: id })} />}
          <ChipTanggal nilai={isi.tanggal} kini={kini} onUbah={(tanggal) => ubah({ tanggal })} />
        </div>
        <Label htmlFor="catatan">Catatan (boleh kosong)</Label>
        <Isian id="catatan" autoComplete="off" maxLength={100} placeholder="Contoh: Toko Sumber Rejeki" value={isi.catatan} onChange={(e) => ubah({ catatan: e.target.value })} className="-mt-[4px]" />
        <TombolNota notaId={lama?.notaId} onLihat={onLihatNota} />
        {onHapus && <button type="button" onClick={onHapus} className="h-[48px] text-[16px] font-bold text-danger">Hapus catatan</button>}
      </Wadah>
      {kategoriBaru && !pindah && (
        <LembarKategori
          jenis={isi.jenis as Arah} panggil={panggil} onTutup={() => setKategoriBaru(false)}
          onTersimpan={async (id) => { await onSegar(); ubah({ kategoriId: id }); setKategoriBaru(false); }}
        />
      )}
    </>
  );
}
