import { useCallback, useEffect, useRef, useState } from 'react';
import { Ditolak, pesanGalat, SesiBerakhir, type Panggil } from '../api.ts';
import { jamSinkron, namaTanggal, tanggalLengkap, tanggalPendek } from '../catatan.ts';
import { Peringatan } from '../komponen/Formulir.tsx';
import { BarisMenu, Kartu } from '../komponen/Kartu.tsx';
import { Lembar } from '../komponen/Lembar.tsx';
import { TombolTanahLiat } from '../komponen/TombolTanahLiat.tsx';
import { ZoneJudul } from '../komponen/Zone.tsx';
import { Gagal } from './Anggota.tsx';

/** `sebelumPulih`: waktu pemulihan terakhir, selama isi sebelumnya masih disimpan. */
export type Cadangan = { hariIni: string; backup: { tanggal: string; ukuran: number; foto: number }[]; sebelumPulih?: string };
export type HasilPulih = { serverId: string; catatan: number; foto: number; tetapMasuk: boolean };
type Pilihan = { buka: string } | { pulihkan: string } | { berkas: File };
const ukuran = (b: number) => (b < 1_000_000 ? `${Math.ceil(b / 1000)} KB` : `${(b / 1_000_000).toFixed(1).replace('.', ',')} MB`);

const POTONG = 1_000_000;
const keBase64 = (b: Blob) => new Promise<string>((ya, gagal) => {
  const r = new FileReader();
  r.onload = () => ya((r.result as string).split(',')[1]);
  r.onerror = () => gagal(new Ditolak('Berkasnya tidak bisa dibaca. Pilih lagi, ya.'));
  r.readAsDataURL(b);
});

export function LayarBackup({ panggil, url, onKembali, onPulih }: { panggil: Panggil; url: string; onKembali: () => void; onPulih: (h: HasilPulih) => void }) {
  const [isi, setIsi] = useState<Cadangan>();
  const [pesan, setPesan] = useState('');
  const [sibuk, setSibuk] = useState(false);
  const [pilih, setPilih] = useState<Pilihan>();
  const [persen, setPersen] = useState<number>();
  const berkas = useRef<HTMLInputElement>(null);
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
  const tutup = () => { setPilih(undefined); setPersen(undefined); };

  async function unduh(tanggal: string) {
    const { tiket } = await panggil<{ tiket: string }>(`backup/${tanggal}/unduh`, {});
    location.href = `${url}/api/backup/unduh/${tiket}`;
    tutup();
  }
  async function pulihkan(x: { pulihkan: string } | { berkas: File }) {
    if ('berkas' in x) {
      if (!x.berkas.size) throw new Ditolak('Berkasnya kosong. Pilih berkas lain, ya.');
      for (let mulai = 0; mulai < x.berkas.size; mulai += POTONG) {
        setPersen(Math.floor((mulai / x.berkas.size) * 100));
        await panggil('backup/unggah', { mulai, isi: await keBase64(x.berkas.slice(mulai, mulai + POTONG)) });
      }
      setPersen(100);
    }
    const hasil = await panggil<HasilPulih>('backup/pulihkan', { dari: 'berkas' in x ? 'unggahan' : x.pulihkan });
    tutup();
    onPulih(hasil);
    if (hasil.tetapMasuk) await muat();
  }

  const membatalkan = pilih && 'pulihkan' in pilih && pilih.pulihkan === 'sebelum';
  return (
    <div className="flex min-h-dvh flex-col">
      <ZoneJudul judul="Datanya aman?" onKembali={onKembali}>Catatan dan foto nota disimpan otomatis tiap hari, 14 hari terakhir.</ZoneJudul>
      <div className="mx-auto flex w-full max-w-[480px] flex-1 flex-col gap-[12px] px-[16px] pt-[24px]">
        {pesan && (isi ? <Peringatan>{pesan}</Peringatan> : <Gagal pesan={pesan} onUlang={() => void muat()} />)}
        {isi && terakhir !== isi.hariIni && <Peringatan>Backup hari ini belum jadi. Tekan Backup sekarang.</Peringatan>}
        {isi && isi.backup.length > 0 && (
          <Kartu>
            {isi.backup.map((b) => (
              <BarisMenu key={b.tanggal} judul={namaTanggal(b.tanggal, isi.hariIni)} keterangan={`${ukuran(b.ukuran)} · ${b.foto} foto`} onClick={() => setPilih({ buka: b.tanggal })} />
            ))}
          </Kartu>
        )}
        {isi && (
          <Kartu>
            <BarisMenu judul="Pulihkan dari berkas" keterangan="Pakai backup yang pernah diunduh, juga untuk pindah server" onClick={() => berkas.current?.click()} />
            {isi.sebelumPulih && <BarisMenu judul="Batalkan pemulihan" keterangan={`Kembali ke isi sebelum dipulihkan, ${jamSinkron(isi.sebelumPulih, isi.hariIni)}`} onClick={() => setPilih({ pulihkan: 'sebelum' })} />}
          </Kartu>
        )}
        <input
          ref={berkas} type="file" hidden aria-label="Berkas backup"
          onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) setPilih({ berkas: f }); }}
        />
        {isi && <p className="text-[14px] leading-[20px] text-muted">Backup ini ada di server yang sama. Unduh sesekali dan simpan di tempat lain, supaya tetap ada kalau servernya rusak.</p>}
        <div className="sticky bottom-0 mt-auto flex bg-bg pt-[12px] pb-[calc(12px+var(--bawah))]">
          <TombolTanahLiat type="button" disabled={sibuk || !isi} onClick={() => void muat({})}>{sibuk && isi ? 'Sebentar…' : 'Backup sekarang'}</TombolTanahLiat>
        </div>
      </div>
      {isi && pilih && 'buka' in pilih && (
        <Lembar key="buka" judul={`Backup ${tanggalLengkap(pilih.buka, isi.hariIni).replace(/^(Hari|Kemarin)/, (x) => x.toLowerCase())}`} tombol="Unduh" onTutup={tutup} onSetuju={() => unduh(pilih.buka)}>
          <p className="text-[16px] leading-[24px]">Unduhannya satu berkas berisi semua catatan, foto nota, dan akun keluarga. Simpan di tempat pribadi.</p>
          <Kartu><BarisMenu judul="Pulihkan" keterangan="Kembalikan semua catatan ke tanggal ini" onClick={() => setPilih({ pulihkan: pilih.buka })} /></Kartu>
        </Lembar>
      )}
      {isi && pilih && !('buka' in pilih) && (
        <Lembar
          key="pulihkan" bahaya tombol={membatalkan ? 'Kembalikan' : 'Pulihkan'} onTutup={tutup} onSetuju={() => pulihkan(pilih)}
          judul={'berkas' in pilih ? 'Pulihkan dari berkas ini?' : membatalkan ? 'Batalkan pemulihan?' : `Pulihkan ke ${tanggalPendek(pilih.pulihkan)}?`}
        >
          {'berkas' in pilih && <p className="text-[16px] leading-[24px] font-bold break-words">{pilih.berkas.name} · {ukuran(pilih.berkas.size)}</p>}
          <p className="text-[16px] leading-[24px]">Semua catatan, dompet, anggota, dan password kembali seperti saat backup itu dibuat. Yang dicatat sesudahnya tidak ikut, di semua HP keluarga.</p>
          <p className="text-[14px] leading-[20px] text-muted">Isi yang sekarang disimpan dulu, jadi pemulihan ini bisa dibatalkan.</p>
          {persen !== undefined && <p role="status" className="text-[14px] leading-[20px] font-bold">{persen < 100 ? `Mengirim berkas, ${persen}%` : 'Memulihkan…'}</p>}
        </Lembar>
      )}
    </div>
  );
}
