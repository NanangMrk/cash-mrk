import { MEREK, type IkonMerek } from './komponen/ikonDompet.ts';
import { useState } from 'react';
import { TidakTerjangkau, type Panggil } from './api.ts';
import type { Sinkron } from './antrean.ts';
import { ribuan, type Data, type Transaksi } from './catatan.ts';
import { Lembar, Panel } from './komponen/Lembar.tsx';
import { DenganMenu } from './komponen/LayarUtama.tsx';
import { LayarAkun } from './layar/Akun.tsx';
import { LayarAnggota, LayarDetailAnggota, LayarTambahAnggota, type Anggota } from './layar/Anggota.tsx';
import { FormCatatan } from './layar/FormCatatan.tsx';
import { KartuPeringatan, LayarAnggaran } from './layar/Anggaran.tsx';
import { hitungAnggaran, peringatanBaru, tandaAnggaran } from './anggaran.ts';
import { LayarAwalBulan } from './layar/AwalBulan.tsx';
import { LayarBackup, type Cadangan } from './layar/Backup.tsx';
import { LayarBerulang, LembarKonfirmasi } from './layar/Berulang.tsx';
import { LayarBeranda } from './layar/Beranda.tsx';
import { LayarDompet, LayarUbahDompet } from './layar/Dompet.tsx';
import { LayarFoto, LayarMembaca } from './layar/FotoNota.tsx';
import { LayarGantiPassword } from './layar/GantiPassword.tsx';
import { LayarKategori } from './layar/Kategori.tsx';
import { isiBaru, LayarBerapa, LayarUntukApa, type Isi } from './layar/Ketik.tsx';
import { LayarLaporan } from './layar/Laporan.tsx';
import { LayarMasuk } from './layar/Masuk.tsx';
import { LayarPeriksa, LayarTercatat } from './layar/PeriksaNota.tsx';
import { LayarPembaca, type Pembaca } from './layar/Pembaca.tsx';
import { LayarServer } from './layar/Server.tsx';
import { LayarSetup } from './layar/Setup.tsx';
import { LayarTerhapus, type Terhapus } from './layar/Terhapus.tsx';
import { IsiRincian, LayarRincian, LayarTransaksi } from './layar/Transaksi.tsx';

const kosong = () => {};
const sesi = {
  url: 'http://192.168.1.10:8080', serverId: 'contoh', token: '',
  user: { name: 'Ayah', username: 'ayah', role: 'admin' },
};
const ua = {
  hp: 'Mozilla/5.0 (Linux; Android 17; SM-S948B Build/X; wv)',
  mac: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)',
};
const anggota: Anggota[] = [
  { id: '1', name: 'Ayah', username: 'ayah', role: 'admin', active: true, saya: true, perangkat: [{ id: 'a', name: ua.hp, lastActiveAt: '2026-12-29T09:45:00Z', ini: true }] },
  { id: '2', name: 'Ibu', username: 'ibu', role: 'anggota', active: true, saya: false, perangkat: [
    { id: 'b', name: ua.hp, lastActiveAt: '2026-12-28T12:10:00Z', ini: false },
    { id: 'c', name: ua.mac, lastActiveAt: '2026-12-20T01:05:00Z', ini: false },
  ] },
  { id: '3', name: 'Kakak', username: 'kakak', role: 'anggota', active: true, saya: false, perangkat: [] },
  { id: '4', name: 'Tante Rina', username: 'rina', role: 'anggota', active: false, saya: false, perangkat: [] },
];
const panggil = (async () => ({ anggota })) as Panggil;

const KINI = '2026-12-29';
const kat = (nama: string, ikon: Data['kategori'][0]['ikon'], jenis: 'masuk' | 'keluar' = 'keluar') => ({ id: `${jenis}-${ikon}`, nama, ikon, jenis, arsip: false });
let nomor = 0;
const cat = (tanggal: string, catatan: string, ikon: string, nominal: number, dompetId: string, oleh: string, x: Partial<Transaksi> = {}): Transaksi => ({
  id: String(++nomor), jenis: 'keluar', nominal, dompetId, dompetTujuanId: null, kategoriId: `${x.jenis ?? 'keluar'}-${ikon}`, tanggal, catatan, oleh, milikku: true, dibuat: '', ...x,
});
const data: Data = {
  user: sesi.user, periode: { nama: '2026-12', mulai: '2026-12-01', selesai: '2026-12-31' }, awalBulan: { sekarang: 1, berikutnya: 1 },
  dompet: [
    { id: 'kas', nama: 'Kas', hewan: 'ayam', saldoAwal: 0, saldo: 650_000, arsip: false },
    { id: 'bank', nama: 'Bank', hewan: 'gajah', saldoAwal: 0, saldo: 3_700_000, arsip: false },
    { id: 'e-wallet', nama: 'E-wallet', hewan: 'ikan', saldoAwal: 0, saldo: 500_000, arsip: false },
  ],
  kategori: [
    kat('Makan', 'makan'), kat('Belanja dapur', 'belanja-dapur'), kat('Belanja campur', 'belanja-campur'), kat('Transport', 'transport'),
    kat('Listrik & air', 'listrik-air'), kat('Internet & pulsa', 'internet-pulsa'), kat('Rumah', 'rumah'), kat('Kesehatan', 'kesehatan'),
    kat('Pendidikan', 'pendidikan'), kat('Hiburan', 'hiburan'), kat('Sosial', 'sosial'), kat('Lain-lain', 'lain-lain'),
    kat('Gaji', 'gaji', 'masuk'), kat('Usaha', 'belanja-campur', 'masuk'), kat('Hadiah', 'sosial', 'masuk'), kat('Lain-lain', 'lain-lain', 'masuk'),
  ],
  transaksi: [
    cat(KINI, 'Toko Sumber Rejeki', 'belanja-dapur', 185_000, 'kas', 'Ibu', { notaId: 'contoh' }),
    cat(KINI, 'Bensin', 'transport', 50_000, 'e-wallet', 'Ayah', { belumTerkirim: true }),
    cat('2026-12-28', 'Gaji Desember', 'gaji', 7_500_000, 'bank', 'Ayah', { jenis: 'masuk' }),
    cat('2026-12-28', 'Makan bersama', 'makan', 165_000, 'e-wallet', 'Ibu'),
    cat('2026-12-27', 'Token listrik', 'listrik-air', 200_000, 'bank', 'Ayah'),
    cat('2026-12-27', 'Apotek', 'kesehatan', 45_000, 'kas', 'Ibu', { notaId: 'contoh' }),
    // Di luar daftar mockup, supaya total keluar bulan ini Rp2.650.000.
    cat('2026-12-05', 'Kontrakan', 'rumah', 2_005_000, 'bank', 'Ayah'),
  ],
};
const dataLaporan: Data = {
      ...data, periodeLalu: { nama: '2026-11', mulai: '2026-11-01', selesai: '2026-11-30' }, bulanPertama: '2026-09',
      transaksi: [
        cat(KINI, 'Toko Sumber Rejeki', 'belanja-dapur', 185_000, 'kas', 'Ibu', { notaId: 'contoh' }), cat('2026-12-20', 'Pasar', 'belanja-dapur', 735_000, 'kas', 'Ibu'),
        cat('2026-12-28', 'Makan bersama', 'makan', 610_000, 'e-wallet', 'Ibu'), cat('2026-12-27', 'Token listrik', 'listrik-air', 450_000, 'bank', 'Ayah'),
        cat('2026-12-26', 'Bensin', 'transport', 370_000, 'e-wallet', 'Ayah'), cat('2026-12-10', '', 'lain-lain', 300_000, 'kas', 'Kakak'),
        cat('2026-11-29', 'Pasar', 'belanja-dapur', 2_970_000, 'kas', 'Ibu'), cat('2026-11-30', 'Pasar', 'belanja-dapur', 500_000, 'kas', 'Ibu'),
      ],
    };
const laporan = (x: Partial<React.ComponentProps<typeof LayarLaporan>> = {}) => (
  <LayarLaporan
    data={dataLaporan}
    kini={KINI} saring={{}} onAnggaran={kosong} panggil={panggil} onSaring={kosong} onKategori={kosong} onBuka={kosong} onKembali={kosong} {...x}
  />
);
const dataAnggaran: Data = { ...dataLaporan, anggaran: [['listrik-air', 400_000], ['makan', 700_000], ['belanja-dapur', 1_500_000], ['transport', 600_000], ['lain-lain', 500_000]].map(([k, batas]) => ({ kategoriId: `keluar-${k}`, batas: Number(batas) })) };
const anggaran = (d: Data = dataAnggaran) => <LayarAnggaran data={d} kini={KINI} panggil={panggil} onSegar={async () => {}} onKembali={kosong} />;
const peringatan = () => { const { baris } = hitungAnggaran(dataAnggaran); return peringatanBaru(baris, tandaAnggaran(baris))[1]; };
const jadwal = (id: string, catatan: string, ikon: string, nominal: number, dompetId: string, mulai: string, x: object = {}) =>
  ({ id, jenis: 'keluar' as const, nominal, dompetId, kategoriId: `keluar-${ikon}`, catatan, setiap: 'bulan' as const, mulai, selesai: [], ...x });
const dataBerulang: Data = {
  ...data, berulang: [
    jadwal('1', 'Internet', 'internet-pulsa', 350_000, 'bank', '2026-12-30'), jadwal('2', '', 'listrik-air', 450_000, 'bank', '2026-12-27'),
    jadwal('3', 'Gaji Ayah', 'gaji', 8_000_000, 'bank', '2027-01-31', { jenis: 'masuk', kategoriId: 'masuk-gaji' }), jadwal('4', 'Iuran sampah', 'rumah', 25_000, 'kas', '2027-01-03', { setiap: 'minggu' }),
  ],
};
const berulang = (d: Data = dataBerulang) => <LayarBerulang data={d} kini={KINI} panggil={panggil} onSegar={async () => {}} onKembali={kosong} onKonfirmasi={kosong} />;
const backup = (n: number, mulai = 29, sebelumPulih?: string) => {
  const isi: Cadangan = { sebelumPulih, hariIni: KINI, backup: Array.from({ length: n }, (_, i) => ({ tanggal: `2026-12-${String(mulai - i).padStart(2, '0')}`, ukuran: 1_430_000 - i * 9000, foto: 41 - i })) };
  return <LayarBackup panggil={(async () => isi) as Panggil} url="" onKembali={kosong} onPulih={kosong} />;
};
const terkirim = { ...data, transaksi: data.transaksi.map((t) => ({ ...t, belumTerkirim: false })) };
const pindah = cat(KINI, '', '', 300_000, 'bank', 'Ayah', { jenis: 'pindah', dompetTujuanId: 'kas', kategoriId: null });
const lengkap: Data = {
  ...data,
  dompet: [...data.dompet, { id: 'tabungan', nama: 'Tabungan sekolah', hewan: 'ayam', saldoAwal: 0, saldo: 12_500_000, arsip: false }],
  transaksi: [pindah, cat(KINI, '', '', -5_000, 'kas', 'Ayah', { jenis: 'sesuaikan', kategoriId: null }), ...data.transaksi],
};
const utama = { sinkron: { status: 'Tersambung', belum: 0, ditolak: 0 } as Sinkron, onFoto: kosong, onKetik: kosong, onBuka: kosong };
const alur = { panggil, onSimpan: async () => {}, onSegar: async () => {}, onKembali: kosong };

function ContohKetik({ langkah, ...x }: Partial<Isi> & { langkah: 'berapa' | 'apa' | 'ubah' }) {
  const persisMockup = langkah !== 'ubah' && x.jenis !== 'pindah';
  const [isi, setIsi] = useState<Isi>({ ...isiBaru(data), nominal: '50000', kategoriId: 'keluar-transport', dompetId: 'e-wallet', tanggal: KINI, ...x });
  const ubah = (y: Partial<Isi>) => setIsi((z) => ({ ...z, ...y }));
  return langkah === 'berapa'
    ? <LayarBerapa isi={isi} ubah={ubah} data={data} persisMockup={persisMockup} onKembali={kosong} onLanjut={kosong} />
    : <LayarUntukApa {...alur} isi={isi} ubah={ubah} data={data} kini={KINI} mengubah={langkah === 'ubah'} persisMockup={persisMockup} onNominal={kosong} onTersimpan={kosong} />;
}

const form = { data: lengkap, kini: KINI, panggil, onSimpan: async () => {}, onSegar: async () => {}, onTutup: kosong, onTersimpan: kosong };
const diTransaksi = (panel: React.ReactNode, terpilih?: string) => (
  <DenganMenu rute="transaksi" admin><LayarTransaksi {...utama} data={lengkap} kini={KINI} terpilih={terpilih} panel={panel} /></DenganMenu>
);
const terhapus: Terhapus[] = [0, 7, 1, 3].map((i, n) => ({
  ...[...data.transaksi, pindah][i], belumTerkirim: false, dihapus: n < 2 ? KINI : n < 3 ? '2026-12-28' : '2026-12-04', sampai: n < 2 ? '2027-01-28' : '2027-01-03',
}));
const isiTerhapus = (transaksi: Terhapus[]) => <LayarTerhapus {...alur} panggil={(async () => ({ transaksi })) as Panggil} data={data} kini={KINI} onPulih={kosong} />;
const pembaca = (x: Partial<Pembaca>, ...kunci: (string | null)[]) => {
  const isi: Pembaca = {
    mode: 'manual', batas: 100, terpakai: 0, galat: null, ...x,
    penyedia: ([['gemini', 'Gemini', 'aistudio.google.com', 'gemini-3.5-flash-lite', 'gemini-helium'], ['claude', 'Claude', 'platform.claude.com', 'claude-haiku-5-5', 'claude-sonnet-5-6'],
      ['openai', 'OpenAI', 'platform.openai.com', 'gpt-6-luna', 'gpt-6.2-sol'], ['deepseek', 'DeepSeek', 'platform.deepseek.com', 'deepseek-flash'],
      ['grok', 'Grok', 'console.x.ai', 'grok-4.3', 'grok-4.7'], ['mistral', 'Mistral', 'console.mistral.ai', 'ministral-14b-2512', 'mistral-large-4-0'], ['openrouter', 'OpenRouter', 'openrouter.ai', 'qwen/qwen3.8-flash', 'qwen/qwen4-max']] as const)
      .map(([id, nama, situs, hemat, kuat], i) => ({ id, nama, situs, model: hemat, saran: kuat ? [hemat, kuat] : [hemat], catatan: id === 'openrouter' ? 'Satu key untuk banyak model, seperti Qwen, Kimi, GLM, dan Llama. Salin nama model dari openrouter.ai/models, pilih yang menerima gambar.' : undefined, akhirKunci: kunci[i] ?? null, aktif: !!kunci[i] && i === 1 })),
  };
  return <LayarPembaca {...alur} panggil={(async () => isi) as Panggil} />;
};
const HASIL = {
  toko: 'Toko Sumber Rejeki', tanggal: null, total: 185_000, diskon: 5_000, biaya: 0,
  item: ([['Beras 5 kg', 74_500], ['Minyak goreng 2 L', 38_000], ['Telur 1 kg', 29_500], ['Gula 1 kg', 17_500], ['Sabun cuci', 22_000], ['Kopi', 8_500]] as const)
    .map(([nama, subtotal]) => ({ nama, jumlah: 1, harga: subtotal, subtotal })),
};
const GERIGI = `polygon(0 0,100% 0,${Array.from({ length: 20 }, (_, i) => `${100 - i * 5}% ${i % 2 ? 100 : 98}%`).join(',')},0 98%)`;
const BarisNota = ({ kiri, kanan, total }: { kiri: string; kanan: string; total?: boolean }) => (
  <span className={`flex justify-between ${total ? 'text-[17px] font-bold' : ''}`}><span>{kiri}</span><span>{kanan}</span></span>
);
/** Nota contoh, pengganti foto. */
const notaContoh = (
  <span className="block w-[280px] bg-[#FDFCF8] px-[18px] pt-[22px] pb-[30px] text-[14px] leading-[1.65] text-[#33393A]" style={{ fontFamily: 'ui-monospace, Menlo, Consolas, monospace', clipPath: GERIGI }}>
    <span className="block text-center text-[16px] font-bold">TOKO SUMBER REJEKI</span>
    <span className="block text-center">2?/12/2026 15.52</span>
    <span className="my-[8px] block border-t border-dashed border-[#8A938C]" />
    {HASIL.item.map((x) => <BarisNota key={x.nama} kiri={x.nama} kanan={ribuan(x.subtotal)} />)}
    <span className="my-[8px] block border-t border-dashed border-[#8A938C]" />
    <BarisNota kiri="Diskon" kanan="-5.000" />
    <BarisNota kiri="TOTAL" kanan="185.000" total />
  </span>
);
const notaBayangan = <span className="block shadow-[0_18px_40px_rgba(0,0,0,0.35)]">{notaContoh}</span>;
const baca = { gambar: notaBayangan, onKembali: kosong, onManual: kosong, onPeriksa: kosong };
const nota = { id: 'contoh', dibuat: '2026-12-29T09:45:00Z', foto: '', siap: true };
const URUT_NOTA = ['belanja-dapur', 'belanja-campur', 'makan', 'rumah'];
const periksa = {
  data: { ...data, transaksi: [cat('2026-12-20', '', 'belanja-dapur', 1000, 'kas', 'Ayah')], kategori: URUT_NOTA.map((i) => data.kategori.find((k) => k.id === `keluar-${i}`)!) },
  kini: KINI, contoh: notaContoh, panggil, onSegar: async () => {}, onKembali: kosong, onBuang: async () => {}, onSimpan: async () => {},
};
const tercatat = { toko: 'Toko Sumber Rejeki', dompet: data.dompet[0], lain: data.dompet.slice(1), nominal: 185_000, onSelesai: kosong, onFotoLagi: kosong };
const dataMerek: Data = { ...data, dompet: (Object.keys(MEREK) as IkonMerek[]).map((h, i) => ({ id: h, nama: MEREK[h].nama, hewan: h, saldoAwal: 0, saldo: 250_000 * (i + 1), arsip: false })) };

const LAYAR: Record<string, React.ReactNode> = {
  '04-foto-nota': <LayarFoto contoh={notaBayangan} onFoto={async () => {}} onKembali={kosong} />,
  '04b-membaca-nota': <LayarMembaca {...baca} hasil={{ toko: HASIL.toko, item: HASIL.item }} />,
  '04c-nota-ketemu': <LayarMembaca {...baca} hasil={HASIL} selesai />,
  '05-periksa-nota': <LayarPeriksa {...periksa} nota={{ ...nota, hasil: HASIL }} />,
  '06-tersimpan': <LayarTercatat {...tercatat} kategori={data.kategori[1]} sisa={{ nominal: 580_000, persen: 61 }} />,
  'nota-offline': <LayarMembaca {...baca} menunggu />,
  'nota-manual': <LayarPeriksa {...periksa} data={data} nota={nota} />,
  'nota-gagal': <LayarPeriksa {...periksa} data={data} nota={{ ...nota, gagal: true }} />,
  'nota-besar': <LayarPeriksa {...periksa} data={data} nota={{ ...nota, hasil: { ...HASIL, item: [], total: 12_345_678_900 } }} />,
  'nota-beda': <LayarPeriksa {...periksa} data={{ ...data, transaksi: [cat(KINI, HASIL.toko, 'belanja-dapur', 190_000, 'kas', 'Ibu', { notaId: 'x' })] }} nota={{ ...nota, hasil: { ...HASIL, total: 190_000, tanggal: KINI } }} />,
  'laptop-periksa': <DenganMenu rute="nota" admin><LayarPeriksa {...periksa} data={data} nota={{ ...nota, hasil: HASIL }} /></DenganMenu>,
  'tersimpan-asli': <LayarTercatat {...tercatat} />,
  'beranda-nota': <LayarBeranda {...utama} data={terkirim} sapa="Sore" pemberitahuan={[{ judul: '1 nota perlu diperiksa', keterangan: 'Toko Sumber Rejeki', ikon: 'belanja-dapur', tombol: 'Buka' }]} />,
  '01-server': <LayarServer awal="http://192.168.1.10:8080" onTersambung={kosong} />,
  '01b-server-localhost': <LayarServer awal="http://localhost:8080" onTersambung={kosong} />,
  '03-beranda': <LayarBeranda {...utama} data={terkirim} sapa="Sore" pemberitahuan={[{ judul: 'Internet, besok', keterangan: 'Rp350.000 dari Bank', ikon: 'internet-pulsa' }]} />,
  '03b-beranda-dompet-bank': <LayarBeranda {...utama} data={terkirim} sapa="Sore" pilihAwal="bank" pemberitahuan={[{ judul: 'Internet, besok', keterangan: 'Rp350.000 dari Bank', ikon: 'internet-pulsa' }]} />,
  '20-laptop-beranda': (
    <DenganMenu rute="" admin>
      <LayarBeranda {...utama} data={{ ...terkirim, transaksi: [0, 1, 2, 4, 3, 5, 6].map((i) => terkirim.transaksi[i]) }} pemberitahuan={[{ judul: 'Internet, besok', keterangan: 'Rp350.000 dari Bank', ikon: 'internet-pulsa' }]} />
    </DenganMenu>
  ),
  'laptop-asli': <DenganMenu rute="" admin={false} status="Offline · 3 belum terkirim"><LayarBeranda {...utama} data={lengkap} /></DenganMenu>,
  'laptop-kosong': <DenganMenu rute="" admin><LayarBeranda {...utama} data={{ ...data, transaksi: [], dompet: data.dompet.map((d) => ({ ...d, saldo: 0 })) }} /></DenganMenu>,
  'laptop-transaksi': <DenganMenu rute="transaksi" admin><LayarTransaksi {...utama} data={lengkap} kini={KINI} /></DenganMenu>,
  'laptop-ubah': diTransaksi(<FormCatatan {...form} wadah={Panel} lama={lengkap.transaksi[2]} onHapus={kosong} />, lengkap.transaksi[2].id),
  'laptop-rincian': diTransaksi(<Panel judul="−Rp185.000" onTutup={kosong}><IsiRincian t={{ ...data.transaksi[0], milikku: false }} data={data} kini={KINI} /></Panel>, '1'),
  'laptop-catat': diTransaksi(<FormCatatan {...form} wadah={Lembar} awal={{ nominal: '50000', kategoriId: 'keluar-transport', tanggal: KINI }} />),
  'laptop-catat-pindah': diTransaksi(<FormCatatan {...form} wadah={Lembar} awal={{ jenis: 'pindah', nominal: '1000000', dompetId: 'bank', dompetTujuanId: 'kas', tanggal: KINI }} />),
  'laptop-dompet': <DenganMenu rute="dompet" admin><LayarDompet data={lengkap} onBuka={kosong} onKembali={kosong} /></DenganMenu>,
  '07-ketik-berapa': <ContohKetik langkah="berapa" />,
  '07b-ketik-uang-masuk': <ContohKetik langkah="berapa" jenis="masuk" nominal="5000000" />,
  '08-ketik-untuk-apa': <ContohKetik langkah="apa" />,
  '10-laporan': laporan(),
  'laporan-kategori': laporan({ kategoriId: 'keluar-belanja-dapur' }),
  'laporan-saring': laporan({ saring: { dompetId: 'kas', oleh: 'Ibu' } }),
  'laporan-gagal': laporan({ saring: { bulan: '2026-10' }, panggil: (async () => { throw new TidakTerjangkau(); }) as Panggil }),
  'laptop-laporan': <DenganMenu rute="laporan" admin>{laporan({ kategoriId: 'keluar-belanja-dapur' })}</DenganMenu>,
  '11-anggaran': anggaran(),
  'anggaran-kosong': anggaran(dataLaporan),
  'anggaran-anggota': anggaran({ ...dataAnggaran, user: { ...sesi.user, role: 'anggota' }, anggaran: dataAnggaran.anggaran!.map((a) => ({ ...a, batas: a.batas / 2 })) }),
  'laptop-anggaran': <DenganMenu rute="anggaran" admin>{anggaran()}</DenganMenu>,
  'peringatan-anggaran': <>{laporan()}<KartuPeringatan p={peringatan()} onLihat={kosong} onTutup={kosong} /></>,
  backup: backup(14),
  'backup-telat': backup(3, 27),
  'backup-pulih': backup(3, 29, '2026-12-29T02:10:00Z'),
  'laptop-backup': <DenganMenu rute="akun" admin>{backup(5)}</DenganMenu>,
  berulang: berulang(),
  'berulang-anggota': berulang({ ...dataBerulang, user: { ...sesi.user, role: 'anggota' }, berulang: dataBerulang.berulang!.slice(2) }),
  'berulang-kosong': berulang(data),
  'laptop-berulang': <DenganMenu rute="berulang" admin>{berulang()}</DenganMenu>,
  'berulang-konfirmasi': <>{berulang()}<LembarKonfirmasi x={{ jadwal: dataBerulang.berulang![1], tanggal: '2026-12-27' }} data={data} kini={KINI} onCatat={async () => {}} onLewati={async () => {}} onTutup={kosong} /></>,
  '09-transaksi': <LayarTransaksi {...utama} data={data} kini={KINI} />,
  '09b-transaksi-masuk': <LayarTransaksi {...utama} data={data} kini={KINI} saringAwal="masuk" />,
  'beranda-asli': <LayarBeranda {...utama} data={lengkap} sapa="Sore" />,
  'beranda-kosong': <LayarBeranda {...utama} sinkron={{ status: 'Offline', belum: 0, ditolak: 0, waktu: '2026-12-29T07:20:00Z' }} data={{ ...data, transaksi: [], dompet: data.dompet.map((d) => ({ ...d, saldo: 0 })) }} sapa="Sore" />,
  'transaksi-asli': <LayarTransaksi {...utama} data={lengkap} kini={KINI} />,
  'pindah-berapa': <ContohKetik langkah="berapa" jenis="pindah" nominal="12500000000" />,
  'pindah-apa': <ContohKetik langkah="apa" jenis="pindah" dompetId="bank" dompetTujuanId="kas" />,
  ubah: <ContohKetik langkah="ubah" catatan="Bensin" />,
  rincian: <LayarRincian t={{ ...data.transaksi[0], milikku: false }} data={data} kini={KINI} onKembali={kosong} />,
  dompet: <LayarDompet data={lengkap} onBuka={kosong} onKembali={kosong} />,
  'dompet-merek': <LayarDompet data={dataMerek} onBuka={kosong} onKembali={kosong} />,
  'beranda-merek': <LayarBeranda {...utama} data={{ ...dataMerek, dompet: dataMerek.dompet.slice(0, 3) }} sapa="Sore" />,
  'beranda-bank': <LayarBeranda {...utama} data={{ ...dataMerek, dompet: dataMerek.dompet.slice(5, 8) }} sapa="Sore" />,
  'tersimpan-merek': <LayarTercatat {...tercatat} dompet={dataMerek.dompet[7]} lain={[dataMerek.dompet[0], dataMerek.dompet[8]]} />,
  'dompet-ubah': <LayarUbahDompet id="bank" data={data} {...alur} />,
  kategori: <LayarKategori data={{ ...data, kategori: data.kategori.map((k) => ({ ...k, arsip: k.nama === 'Hiburan' })) }} {...alur} />,
  'awal-bulan': <LayarAwalBulan data={{ ...data, awalBulan: { sekarang: 1, berikutnya: 25 } }} {...alur} onTersimpan={kosong} />,
  'awal-bulan-tetap': <LayarAwalBulan data={data} {...alur} onTersimpan={kosong} />,
  'laptop-awal-bulan': <DenganMenu rute="awal-bulan" admin><LayarAwalBulan data={{ ...data, awalBulan: { sekarang: 1, berikutnya: 25 } }} {...alur} onTersimpan={kosong} /></DenganMenu>,
  'baca-nota': pembaca({ mode: 'ai', terpakai: 12 }, 'x7Qa', 'b2Kd'),
  'baca-nota-kosong': pembaca({}),
  'baca-nota-galat': pembaca({ mode: 'ai', terpakai: 100, galat: 'Claude menolak karena terlalu sering dipakai atau kuotanya habis.' }, null, 'b2Kd'),
  'baca-nota-lokal': pembaca({ mode: 'lokal' }),
  'laptop-baca-nota': <DenganMenu rute="baca-nota" admin>{pembaca({ mode: 'ai', terpakai: 12 }, 'x7Qa', 'b2Kd')}</DenganMenu>,
  terhapus: isiTerhapus(terhapus),
  'terhapus-kosong': isiTerhapus([]),
  'laptop-terhapus': <DenganMenu rute="terhapus" admin>{isiTerhapus(terhapus)}</DenganMenu>,
  'beranda-offline': <LayarBeranda {...utama} sinkron={{ status: 'Offline', belum: 3, ditolak: 1, waktu: '2026-12-28T07:20:00Z' }} data={{ ...data, transaksi: data.transaksi.map((t, i) => ({ ...t, belumTerkirim: i < 3, ditolak: i ? undefined : 'x' })) }} sapa="Siang" />,
  'ubah-ditolak': <LayarUntukApa {...alur} isi={{ ...isiBaru(data), nominal: '50000', kategoriId: 'keluar-transport', dompetId: 'e-wallet' }} ubah={kosong} data={data} mengubah ditolak="Pilih dompetnya dulu." onNominal={kosong} onTersimpan={kosong} />,
  'akun-antrean': <LayarAkun sesi={sesi} sinkron={{ status: 'Offline', belum: 3, ditolak: 0, waktu: '2026-12-28T07:20:00Z' }} onPeriksa={kosong} onBuka={kosong} onKeluar={kosong} />,
  setup: <LayarSetup server={sesi} onMasuk={kosong} />,
  akun: <LayarAkun apk="1.1.0" sesi={sesi} sinkron={{ ...utama.sinkron, waktu: '2026-12-29T07:20:00Z' }} onPeriksa={kosong} onBuka={kosong} onGantiServer={kosong} onKeluar={kosong} />,
  password: <LayarGantiPassword panggil={panggil} onKembali={kosong} onSelesai={kosong} />,
  anggota: <LayarAnggota panggil={panggil} onKembali={kosong} onBuka={kosong} />,
  'anggota-tambah': <LayarTambahAnggota panggil={panggil} onKembali={kosong} />,
  'anggota-detail': <LayarDetailAnggota id="2" panggil={panggil} onKembali={kosong} />,
  '02-masuk': (
    <LayarMasuk
      server={{ url: 'http://192.168.1.10:8080', serverId: 'contoh' }}
      isiAwal={{ username: 'ayah', password: 'contoh-saja' }}
      onKembali={kosong} onMasuk={kosong}
    />
  ),
};

/** Komponen asli dengan data mockup, tanpa API. Hanya ada di mode pengembangan. */
export function Pratinjau({ nama }: { nama: string }) {
  return (
    <div style={nama.startsWith('2') ? {} : { '--atas': '40px', '--bawah': '24px' } as React.CSSProperties}>
      {LAYAR[nama] ?? <p>Belum ada pratinjau untuk "{nama}".</p>}
    </div>
  );
}
