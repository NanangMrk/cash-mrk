import { useState } from 'react';
import { pesanGalat, SesiBerakhir, type Panggil } from '../api.ts';
import { IsianSandi, Label, LayarFormulir, Peringatan } from '../komponen/Formulir.tsx';
import { ZoneJudul } from '../komponen/Zone.tsx';

export function LayarGantiPassword({ panggil, onKembali, onSelesai }: {
  panggil: Panggil; onKembali: () => void; onSelesai: () => void;
}) {
  const [lama, setLama] = useState('');
  const [baru, setBaru] = useState('');
  const [pesan, setPesan] = useState('');
  const [sibuk, setSibuk] = useState(false);

  async function simpan() {
    setSibuk(true);
    setPesan('');
    try {
      await panggil('me/password', { lama, baru });
      onSelesai();
    } catch (e) {
      if (!(e instanceof SesiBerakhir)) setPesan(pesanGalat(e));
      setSibuk(false);
    }
  }

  return (
    <LayarFormulir
      tombol={sibuk ? 'Sebentar…' : 'Simpan'} mati={sibuk || !lama || !baru} onKirim={simpan}
      zone={<ZoneJudul judul="Password barunya apa?" onKembali={onKembali} />}
    >
      <Label htmlFor="lama">Password sekarang</Label>
      <IsianSandi id="lama" autoComplete="current-password" value={lama} onChange={(e) => setLama(e.target.value)} />
      <Label htmlFor="baru" className="mt-[8px]">Password baru</Label>
      <IsianSandi id="baru" autoComplete="new-password" value={baru} onChange={(e) => setBaru(e.target.value)} />
      {pesan && <Peringatan>{pesan}</Peringatan>}
      <p className="text-[14px] leading-[20px] text-muted">
        Minimal 8 huruf. Perangkat lain akan keluar, perangkat ini tetap masuk.
      </p>
    </LayarFormulir>
  );
}
