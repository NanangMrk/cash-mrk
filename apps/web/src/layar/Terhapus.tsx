import { useCallback, useEffect, useState } from 'react';
import { pesanGalat, SesiBerakhir, type Panggil } from '../api.ts';
import { hariIni, namaTanggal, tanggalPendek, uraikan, type Data, type Transaksi } from '../catatan.ts';
import { BarisTransaksi } from '../komponen/BarisTransaksi.tsx';
import { Lembar } from '../komponen/Lembar.tsx';
import { ZoneJudul } from '../komponen/Zone.tsx';
import { Gagal, Isi } from './Anggota.tsx';
import { BarisRincian } from './Transaksi.tsx';

/** `dihapus` dan `sampai` (hari terakhir bisa dipulihkan) berupa "YYYY-MM-DD". */
export type Terhapus = Transaksi & { dihapus: string; sampai: string };

export function LayarTerhapus({ data, kini = hariIni(), panggil, onKembali, onPulih }: {
  data: Data; kini?: string; panggil: Panggil; onKembali: () => void; onPulih: () => void;
}) {
  const [isi, setIsi] = useState<Terhapus[]>();
  const [pesan, setPesan] = useState('');
  const [pilih, setPilih] = useState<Terhapus>();
  const muat = useCallback(async () => {
    setPesan('');
    try {
      setIsi((await panggil<{ transaksi: Terhapus[] }>('terhapus')).transaksi);
    } catch (e) {
      if (!(e instanceof SesiBerakhir)) setPesan(pesanGalat(e));
    }
  }, [panggil]);
  useEffect(() => { void muat(); }, [muat]);

  return (
    <div className="flex min-h-dvh flex-col">
      <ZoneJudul judul="Mana yang mau dipulihkan?" onKembali={onKembali}>Catatan yang dihapus bisa dipulihkan selama 30 hari.</ZoneJudul>
      <Isi>
        {pesan && <Gagal pesan={pesan} onUlang={muat} />}
        {isi?.length === 0 && <p className="text-[16px] leading-[24px] text-muted">Tidak ada catatan yang dihapus dalam 30 hari terakhir.</p>}
        {[...new Set(isi?.map((t) => t.dihapus))].map((hari) => (
          <section key={hari}>
            <h2 className="py-[4px] text-[14px] leading-[20px] font-bold text-muted">Dihapus {namaTanggal(hari, kini).replace(/^(Hari|Kemarin)/, (x) => x.toLowerCase())}</h2>
            {isi!.filter((t) => t.dihapus === hari).map((t) => <BarisTransaksi key={t.id} t={t} data={data} onClick={() => setPilih(t)} />)}
          </section>
        ))}
      </Isi>
      {pilih && (
        <Lembar
          judul={`Pulihkan ${uraikan(pilih, data).nominal}?`} tombol="Pulihkan" onTutup={() => setPilih(undefined)}
          onSetuju={async () => { await panggil(`transaksi/${pilih.id}/pulihkan`, {}); setPilih(undefined); onPulih(); await muat(); }}
        >
          <BarisRincian t={pilih} data={data} kini={kini} />
          <p className="text-[14px] leading-[20px] text-muted">Saldo dompetnya ikut berubah lagi. Bisa dipulihkan sampai {tanggalPendek(pilih.sampai)}.</p>
        </Lembar>
      )}
    </div>
  );
}
