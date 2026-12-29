import { namaTanggal, uraikan, type Data, type Transaksi } from '../catatan.ts';
import { GambarTransaksi, LabelAntrean } from '../komponen/BarisTransaksi.tsx';

// Kolom yang disembunyikan saat panel rincian membuat tabelnya sempit.
const KATEGORI = 'hidden @[680px]:table-cell';
const PENCATAT = 'hidden @[820px]:table-cell';
const DOMPET = 'hidden @[500px]:table-cell';
const kepala = 'sticky top-0 z-1 bg-surface py-[12px] pr-[16px] font-bold first:rounded-tl-[28px] first:pl-[20px] last:rounded-tr-[28px] last:pr-[20px]';
const sel = 'border-t border-line py-[8px] pr-[16px] first:pl-[20px] last:pr-[20px] group-last:first:rounded-bl-[26px] group-last:last:rounded-br-[26px]';

/** Daftar transaksi di laptop. Seluruh baris bisa diklik; tombol di keterangan untuk keyboard dan pembaca layar. */
export const TabelTransaksi = ({ isi, data, kini, terpilih, onPilih }: {
  isi: Transaksi[]; data: Data; kini: string; terpilih?: string; onPilih: (id: string) => void;
}) => (
  <div className="@container rounded-[28px] border-[1.5px] border-line bg-surface">
    <table className="w-full border-separate border-spacing-0 text-left text-[14px] leading-[20px]">
      <thead className="text-muted">
        <tr>
          <th scope="col" className={kepala}>Tanggal</th>
          <th scope="col" className={kepala}>Keterangan</th>
          <th scope="col" className={`${kepala} ${KATEGORI}`}>Kategori</th>
          <th scope="col" className={`${kepala} ${DOMPET}`}>Dompet</th>
          <th scope="col" className={`${kepala} ${PENCATAT}`}>Pencatat</th>
          <th scope="col" className={`${kepala} text-right`}>Nominal</th>
        </tr>
      </thead>
      <tbody>
        {isi.map((t) => {
          const u = uraikan(t, data);
          return (
            <tr key={t.id} onClick={() => onPilih(t.id)} className={`group cursor-pointer ${t.id === terpilih ? '[&>td]:bg-zone' : 'hover:[&>td]:bg-zone/40'}`}>
              <td className={`${sel} whitespace-nowrap text-muted`}>{namaTanggal(t.tanggal, kini)}</td>
              <td className={`${sel} w-full`}>
                <button
                  type="button" aria-pressed={t.id === terpilih}
                  className="flex min-h-[48px] items-center gap-[12px] text-left"
                >
                  <GambarTransaksi t={t} data={data} />
                  <span className="min-w-0">
                    <span className="block text-[16px] leading-[22px] font-bold [overflow-wrap:anywhere]">{u.judul}</span>
                    {t.notaId && <span className="block text-muted">dari nota</span>}
                  </span>
                </button>
              </td>
              <td className={`${sel} ${KATEGORI} whitespace-nowrap`}>{u.jenis}</td>
              <td className={`${sel} ${DOMPET} whitespace-nowrap`}>{u.dompet}</td>
              <td className={`${sel} ${PENCATAT} whitespace-nowrap`}>{t.oleh}</td>
              <td className={`${sel} text-right whitespace-nowrap`}>
                <span className={`block text-[16px] leading-[22px] font-bold ${t.jenis === 'masuk' ? 'text-primary' : ''}`}>{u.nominal}</span>
                <LabelAntrean t={t} />
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  </div>
);
