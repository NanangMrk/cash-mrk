import { useCallback, useEffect, useState } from 'react';
import { pesanGalat, SesiBerakhir, type Panggil } from '../api.ts';
import { namaTanggal } from '../catatan.ts';
import { Peringatan } from '../komponen/Formulir.tsx';
import { Kartu } from '../komponen/Kartu.tsx';
import { TombolTanahLiat } from '../komponen/TombolTanahLiat.tsx';
import { ZoneJudul } from '../komponen/Zone.tsx';
import { Gagal } from './Anggota.tsx';

export type Cadangan = { hariIni: string; backup: { tanggal: string; ukuran: number; foto: number }[] };
const ukuran = (b: number) => (b < 1_000_000 ? `${Math.ceil(b / 1000)} KB` : `${(b / 1_000_000).toFixed(1).replace('.', ',')} MB`);

export function LayarBackup({ panggil, onKembali }: { panggil: Panggil; onKembali: () => void }) {
  const [isi, setIsi] = useState<Cadangan>();
  const [pesan, setPesan] = useState('');
  const [sibuk, setSibuk] = useState(false);
  const muat = useCallback(async (buat?: object) => {
    setPesan('');
    setSibuk(true);
    try {
      setIsi(await panggil<Cadangan>('backup', buat));
    } catch (e) {
      if (!(e instanceof SesiBerakhir)) setPesan(pesanGalat(e));
    }
    setSibuk(false);
  }, [panggil]);
  useEffect(() => { void muat(); }, [muat]);
  const terakhir = isi?.backup[0]?.tanggal;

  return (
    <div className="flex min-h-dvh flex-col">
      <ZoneJudul judul="Datanya aman?" onKembali={onKembali}>Catatan dan foto nota disimpan otomatis tiap hari, 14 hari terakhir.</ZoneJudul>
      <div className="mx-auto flex w-full max-w-[480px] flex-1 flex-col gap-[12px] px-[16px] pt-[24px]">
        {pesan && (isi ? <Peringatan>{pesan}</Peringatan> : <Gagal pesan={pesan} onUlang={() => void muat()} />)}
        {isi && terakhir !== isi.hariIni && <Peringatan>Backup hari ini belum jadi. Tekan Backup sekarang.</Peringatan>}
        {isi && isi.backup.length > 0 && (
          <Kartu>
            {isi.backup.map((b) => (
              <div key={b.tanggal} className="flex min-h-[52px] items-center justify-between gap-[12px] px-[16px] py-[8px]">
                <span className="text-[16px] leading-[22px] font-bold">{namaTanggal(b.tanggal, isi.hariIni)}</span>
                <span className="text-right text-[14px] leading-[20px] text-muted">{ukuran(b.ukuran)} · {b.foto} foto</span>
              </div>
            ))}
          </Kartu>
        )}
        {isi && <p className="text-[14px] leading-[20px] text-muted">Backup ini ada di server yang sama. Salin juga ke tempat lain sesekali, supaya tetap ada kalau servernya rusak. Cara menyalin dan memulihkan ada di README.</p>}
        <div className="sticky bottom-0 mt-auto flex bg-bg pt-[12px] pb-[calc(12px+var(--bawah))]">
          <TombolTanahLiat type="button" disabled={sibuk || !isi} onClick={() => void muat({})}>{sibuk && isi ? 'Sebentar…' : 'Backup sekarang'}</TombolTanahLiat>
        </div>
      </div>
    </div>
  );
}
