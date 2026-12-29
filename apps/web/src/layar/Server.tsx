import { useState } from 'react';
import { cekServer, pesanGalat } from '../api.ts';
import { Isian, Label, LayarFormulir, Peringatan } from '../komponen/Formulir.tsx';
import { RakCelengan } from '../komponen/RakCelengan.tsx';
import { Zone } from '../komponen/Zone.tsx';
import type { Server } from '../simpanan.ts';
import { adalahLocalhost, rapikanLink } from '../tautan.ts';

export function LayarServer({ awal, onTersambung }: { awal: string; onTersambung: (s: Server) => void }) {
  const [link, setLink] = useState(awal);
  const [salah, setSalah] = useState('');
  const [sibuk, setSibuk] = useState(false);
  const pesan = adalahLocalhost(link)
    ? 'localhost di HP berarti HP ini sendiri. Pakai IP server, contoh 192.168.1.10.'
    : salah;

  async function sambungkan() {
    const hasil = rapikanLink(link);
    if ('salah' in hasil) return setSalah(hasil.salah);
    setLink(hasil.url);
    setSibuk(true);
    try {
      const { server, perluSetup } = await cekServer(hasil.url);
      if (perluSetup) setSalah(`Server ini belum punya akun. Buka ${hasil.url} di browser dulu untuk membuatnya.`);
      else onTersambung(server);
    } catch (e) {
      setSalah(pesanGalat(e));
    } finally {
      setSibuk(false);
    }
  }

  return (
    <LayarFormulir
      tombol={sibuk ? 'Menyambungkan…' : 'Sambungkan'}
      mati={sibuk || adalahLocalhost(link) || link.trim().length <= 3}
      onKirim={sambungkan}
      zone={
        <Zone tinggi={356}>
          <div className="px-[16px] pt-[28px]">
            <div className="text-[16px] leading-[24px] font-bold text-primary">cash-mrk</div>
            <h1 className="mt-[4px] text-[34px] leading-[42px] font-extrabold tracking-[-0.03em]">Alamat servernya apa?</h1>
          </div>
          <div className="absolute inset-x-[16px] bottom-[40px]">
            <RakCelengan hewan={['ayam', 'gajah', 'ikan']} ukuran={112} tumpang={7} />
          </div>
        </Zone>
      }
    >
      <Label htmlFor="srv">Link server</Label>
      <Isian
        id="srv" type="url" inputMode="url" placeholder="http://192.168.1.10:8080" aria-describedby="srvh"
        value={link} onChange={(e) => { setLink(e.target.value); setSalah(''); }}
      />
      {pesan ? <Peringatan>{pesan}</Peringatan> : (
        <p id="srvh" className="text-[14px] leading-[20px] text-muted">
          Pakai IP kalau satu WiFi, atau domain kalau dari luar rumah.
        </p>
      )}
    </LayarFormulir>
  );
}
