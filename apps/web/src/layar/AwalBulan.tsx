import { useState } from 'react';
import { pesanGalat, SesiBerakhir, type Panggil } from '../api.ts';
import { periodeLanjut, tanggalPendek, type Data } from '../catatan.ts';
import { TeksAngka } from '../komponen/AngkaUtama.tsx';
import { LayarFormulir, Peringatan } from '../komponen/Formulir.tsx';
import { Kartu } from '../komponen/Kartu.tsx';
import { TombolKembali } from '../komponen/TombolKembali.tsx';
import { Zone } from '../komponen/Zone.tsx';

const jumlahHari = (p: { mulai: string; selesai: string }) => (Date.parse(p.selesai) - Date.parse(p.mulai)) / 86400_000 + 1;

export function LayarAwalBulan({ data, panggil, onSegar, onKembali, onTersimpan }: {
  data: Data; panggil: Panggil; onSegar: () => Promise<void>; onKembali: () => void; onTersimpan: (mulai: string) => void;
}) {
  const { periode, awalBulan } = data;
  const [tanggal, setTanggal] = useState(awalBulan.berikutnya);
  const [pesan, setPesan] = useState('');
  const [sibuk, setSibuk] = useState(false);
  const berikutnya = periodeLanjut(periode, tanggal);
  const setelahnya = periodeLanjut(berikutnya, tanggal);
  // Tanpa pergantian, periode berikutnya sudah sama polanya dengan yang sesudahnya.
  const peralihan = tanggal !== awalBulan.sekarang;

  async function simpan() {
    setSibuk(true);
    setPesan('');
    try {
      await panggil('awal-bulan', { tanggal, sejak: berikutnya.nama });
      onTersimpan(berikutnya.mulai);
    } catch (e) {
      if (!(e instanceof SesiBerakhir)) setPesan(pesanGalat(e));
      void onSegar(); // mungkin bulannya baru saja berganti
      setSibuk(false);
    }
  }

  return (
    <LayarFormulir
      tombol={sibuk ? 'Sebentar…' : 'Simpan'} mati={sibuk || tanggal === awalBulan.berikutnya} onKirim={simpan}
      zone={(
        <Zone>
          <div className="flex h-[56px] items-center px-[16px]"><TombolKembali onClick={onKembali} /></div>
          <div className="px-[16px] pb-[24px]">
            <h1 className="text-[14px] leading-[20px] font-semibold text-muted">Bulanmu mulai tanggal berapa?</h1>
            <TeksAngka>{`Tanggal ${tanggal}`}</TeksAngka>
          </div>
        </Zone>
      )}
    >
      <div role="group" aria-label="Tanggal mulai" className="grid grid-cols-[repeat(7,minmax(0,1fr))] gap-[4px]">
        {Array.from({ length: 28 }, (_, i) => i + 1).map((n) => (
          <button
            key={n} type="button" aria-label={`Tanggal ${n}`} aria-pressed={n === tanggal} onClick={() => setTanggal(n)}
            className={`h-[48px] rounded-[16px] border-2 text-[16px] font-bold ${n === tanggal ? 'border-primary bg-primary text-white' : 'border-line bg-surface'}`}
          >
            {n}
          </button>
        ))}
      </div>
      <div aria-live="polite" className="mt-[12px]">
        <Kartu>
          {([['Bulan ini', periode], ['Periode berikutnya', berikutnya], ...(peralihan ? [['Setelah itu', setelahnya] as const] : [])] as const).map(([nama, p]) => (
            <div key={nama} className="flex min-h-[52px] items-center justify-between gap-[12px] px-[16px] py-[8px]">
              <span className="text-[14px] leading-[20px] text-muted">{nama}</span>
              <span className="text-right">
                <span className="block text-[16px] leading-[22px] font-bold">{tanggalPendek(p.mulai)}–{tanggalPendek(p.selesai)}</span>
                {p === berikutnya && peralihan && <span className="block text-[14px] leading-[20px] text-muted">{jumlahHari(p)} hari, masa peralihan</span>}
              </span>
            </div>
          ))}
        </Kartu>
      </div>
      <p className="text-[14px] leading-[20px] text-muted">Bulan ini dan bulan-bulan sebelumnya tidak berubah.</p>
      {pesan && <Peringatan>{pesan}</Peringatan>}
    </LayarFormulir>
  );
}
