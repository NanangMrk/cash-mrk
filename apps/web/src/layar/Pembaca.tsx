import { useCallback, useEffect, useRef, useState } from 'react';
import { pesanGalat, SesiBerakhir, type Panggil } from '../api.ts';
import { rupiah, tanggalPendek } from '../catatan.ts';
import { Isian, IsianSandi, Label, Peringatan } from '../komponen/Formulir.tsx';
import { BarisMenu, Kartu } from '../komponen/Kartu.tsx';
import { Lembar } from '../komponen/Lembar.tsx';
import { Segmen } from '../komponen/Pilihan.tsx';
import { TombolTanahLiat } from '../komponen/TombolTanahLiat.tsx';
import { ZoneJudul } from '../komponen/Zone.tsx';
import { kecilkan, type HasilNota } from '../nota.ts';
import { Gagal, Isi } from './Anggota.tsx';
import { DaftarItem } from './PeriksaNota.tsx';

/** `saran`: model hemat, lalu model yang lebih kuat kalau ada. */
type Penyedia = { id: string; nama: string; situs: string; model: string; saran: string[]; catatan?: string; akhirKunci: string | null; aktif: boolean };
export type Pembaca = { mode: 'ai' | 'lokal' | 'cadangan' | 'manual'; batas: number; terpakai: number; galat: string | null; penyedia: Penyedia[] };
type Tes = { hasil: HasilNota | null; detik: number; lokal: boolean };

const ribuan = (n: number) => n.toLocaleString('id-ID');

export function LayarPembaca({ panggil, onSegar, onKembali }: { panggil: Panggil; onSegar: () => Promise<void>; onKembali: () => void }) {
  const [isi, setIsi] = useState<Pembaca>();
  const [pesan, setPesan] = useState('');
  const [sibuk, setSibuk] = useState<'mode' | 'tes'>();
  const [pilih, setPilih] = useState<Penyedia>();
  const [hapus, setHapus] = useState<Penyedia>();
  const [batas, setBatas] = useState<string>();
  const [tes, setTes] = useState<Tes>();
  const berkas = useRef<HTMLInputElement>(null);
  const muat = useCallback(async () => {
    setPesan('');
    try {
      setIsi(await panggil<Pembaca>('pembaca'));
    } catch (e) {
      if (!(e instanceof SesiBerakhir)) setPesan(pesanGalat(e));
    }
  }, [panggil]);
  useEffect(() => { void muat(); }, [muat]);
  const aktif = isi?.penyedia.find((p) => p.aktif);

  /** Menyimpan, lalu menampilkan keadaan terbaru dari server. */
  async function simpan(jalur: string, data: object) {
    await panggil(jalur, data);
    await muat();
    void onSegar();
  }
  async function pilihMode(mode: Pembaca['mode']) {
    setSibuk('mode');
    try {
      await simpan('pembaca', { mode });
    } catch (e) {
      if (!(e instanceof SesiBerakhir)) setPesan(pesanGalat(e));
    }
    setSibuk(undefined);
  }
  async function jalankanTes(f: File) {
    setSibuk('tes');
    setPesan('');
    let gagal = '';
    try {
      const foto = await kecilkan(f).catch(() => { gagal = 'Fotonya tidak bisa dibuka. Coba foto lain, ya.'; });
      if (foto) setTes(await panggil<Tes>('nota/tes', { foto }));
    } catch (e) {
      if (!(e instanceof SesiBerakhir)) gagal = pesanGalat(e);
    }
    await muat(); // jatahnya berkurang
    if (gagal) setPesan(gagal);
    setSibuk(undefined);
  }

  const MODE = [
    ['ai', 'AI', `Foto nota dikirim ke ${aktif?.nama ?? 'penyedia yang dipilih'} untuk dibaca. Hasilnya tetap kamu periksa dulu.`],
    ['lokal', 'Lokal', 'Dibaca di server sendiri, fotonya tidak keluar.'],
    ['cadangan', 'AI, cadangan lokal', `Dikirim ke ${aktif?.nama ?? 'penyedia yang dipilih'} dulu. Kalau gagal atau batasnya habis, dibaca di server sendiri.`],
    ['manual', 'Isi sendiri', 'Foto hanya disimpan di server rumah.'],
  ] as const;

  return (
    <div className="flex min-h-dvh flex-col">
      <ZoneJudul judul="Nota dibaca pakai apa?" onKembali={onKembali} />
      <Isi>
        {pesan && (isi ? <Peringatan>{pesan}</Peringatan> : <Gagal pesan={pesan} onUlang={muat} />)}
        {isi && (
          <>
            {isi.galat && isi.galat !== pesan && <Peringatan>Terakhir kali gagal: {isi.galat}</Peringatan>}
            <fieldset disabled={!!sibuk}>
              <legend className="sr-only">Cara membaca nota</legend>
              <Kartu>
                {MODE.map(([nilai, nama, arti]) => {
                  const perluKey = !aktif && (nilai === 'ai' || nilai === 'cadangan');
                  return (
                    <label key={nilai} className={`flex min-h-[60px] items-center gap-[12px] px-[16px] py-[10px] ${perluKey ? '' : 'cursor-pointer'}`}>
                      <input
                        type="radio" name="mode" checked={isi.mode === nilai} disabled={perluKey} className="size-[20px] flex-none accent-primary"
                        onChange={() => void pilihMode(nilai)}
                      />
                      <span>
                        <span className={`block text-[16px] leading-[22px] font-bold ${perluKey ? 'text-muted' : ''}`}>{nama}</span>
                        <span className="block text-[14px] leading-[20px] text-muted">{perluKey ? 'Isi API key salah satu penyedia di bawah dulu.' : arti}</span>
                      </span>
                    </label>
                  );
                })}
              </Kartu>
            </fieldset>
            <section>
              <h2 className="py-[4px] text-[14px] leading-[20px] font-bold text-muted">Penyedia AI</h2>
              <Kartu>
                {isi.penyedia.map((p) => (
                  <BarisMenu
                    key={p.id} judul={p.nama} onClick={() => setPilih(p)}
                    keterangan={p.akhirKunci ? `${p.aktif ? 'Aktif' : 'Siap'} · ${p.model} · key …${p.akhirKunci}` : 'Belum ada API key'}
                  />
                ))}
              </Kartu>
            </section>
            <Kartu>
              <BarisMenu judul="Batas per bulan" keterangan={`Terpakai ${ribuan(isi.terpakai)} dari ${ribuan(isi.batas)} nota bulan ini`} onClick={() => setBatas(String(isi.batas))} />
            </Kartu>
            <div className="sticky bottom-0 mt-auto flex bg-bg pt-[12px]">
              <TombolTanahLiat type="button" disabled={!!sibuk} onClick={() => berkas.current?.click()}>
                {sibuk === 'tes' ? 'Sedang membaca…' : 'Tes dengan foto nota'}
              </TombolTanahLiat>
            </div>
            <input
              ref={berkas} type="file" accept="image/*" hidden aria-label="Foto nota untuk tes"
              onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void jalankanTes(f); }}
            />
          </>
        )}
      </Isi>
      {pilih && (
        <LembarPenyedia
          p={pilih} onTutup={() => setPilih(undefined)} onHapus={() => { setHapus(pilih); setPilih(undefined); }}
          onSimpan={async (x) => { await simpan(`pembaca/${pilih.id}`, x); setPilih(undefined); }}
        />
      )}
      {hapus && (
        <Lembar
          judul={`Hapus API key ${hapus.nama}?`} tombol="Hapus" bahaya onTutup={() => setHapus(undefined)}
          onSetuju={async () => { await simpan(`pembaca/${hapus.id}`, { hapus: true }); setHapus(undefined); }}
        >
          <p className="text-[16px] leading-[24px]">{hapus.aktif ? 'Nota tidak dikirim ke AI lagi sampai kamu memilih penyedia lain.' : 'Untuk memakainya lagi, kamu perlu mengisi API key dari awal.'}</p>
        </Lembar>
      )}
      {batas !== undefined && (
        <Lembar judul="Paling banyak berapa nota sebulan?" tombol="Simpan" onTutup={() => setBatas(undefined)} onSetuju={async () => { await simpan('pembaca', { batas: Number(batas) }); setBatas(undefined); }}>
          <Isian aria-label="Batas nota per bulan" inputMode="numeric" value={batas} onChange={(e) => setBatas(e.target.value.replace(/\D/g, '').slice(0, 5))} />
          <p className="text-[14px] leading-[20px] text-muted">Tes juga dihitung. Yang dibaca di server sendiri tidak dihitung. Kalau sudah habis, nota tetap bisa difoto dan diisi sendiri.</p>
        </Lembar>
      )}
      {tes && (
        <Lembar
          judul={tes.hasil ? `Terbaca dalam ${String(tes.detik).replace('.', ',')} detik${tes.lokal ? ' di server sendiri' : ''}` : 'Notanya belum terbaca'} onTutup={() => setTes(undefined)}
          {...(tes.hasil && isi?.mode === 'manual' && { tombol: tes.lokal ? 'Pakai Lokal' : 'Pakai AI', onSetuju: async () => { await simpan('pembaca', { mode: tes.lokal ? 'lokal' : 'ai' }); setTes(undefined); } })}
        >
          {tes.hasil ? (
            <>
              <p className="text-[16px] leading-[24px]">
                <b className="break-words">{tes.hasil.toko ?? 'Nama toko tidak terbaca'}</b><br />
                {tes.hasil.tanggal ? tanggalPendek(tes.hasil.tanggal) : 'Tanggal tidak terbaca'} · {tes.hasil.total ? `Total ${rupiah(tes.hasil.total)}` : 'Total tidak terbaca'}
              </p>
              <DaftarItem hasil={tes.hasil} />
              <p className="text-[14px] leading-[20px] text-muted">Cocokkan dengan notanya. Hasil tes tidak dicatat.</p>
            </>
          ) : <p className="text-[16px] leading-[24px]">{tes.lokal ? 'Total dan barangnya tidak ketemu. Coba foto yang lebih terang dan lurus.' : 'Penyedianya menjawab, tetapi tidak menemukan isi nota. Coba foto yang lebih terang, atau model lain.'}</p>}
        </Lembar>
      )}
    </div>
  );
}

function LembarPenyedia({ p, onSimpan, onHapus, onTutup }: {
  p: Penyedia; onSimpan: (x: { kunci: string; model: string }) => Promise<void>; onHapus: () => void; onTutup: () => void;
}) {
  const [kunci, setKunci] = useState('');
  const [model, setModel] = useState(p.model);
  return (
    <Lembar judul={p.nama} tombol="Pakai" mati={!model.trim() || (!p.akhirKunci && !kunci.trim())} onTutup={onTutup} onSetuju={() => onSimpan({ kunci, model })}>
      <div className="flex flex-col gap-[8px]">
        <Label htmlFor="kunci">API key</Label>
        <IsianSandi id="kunci" autoComplete="off" placeholder={p.akhirKunci ? `Tersimpan, berakhiran ${p.akhirKunci}` : undefined} value={kunci} onChange={(e) => setKunci(e.target.value)} />
        <p className="text-[14px] leading-[20px] text-muted">
          {p.akhirKunci ? 'Kosongkan kalau tidak diganti.' : `Dibuat di ${p.situs}. Disimpan terkunci di server dan tidak ditampilkan lagi.`}
        </p>
        <Label htmlFor="model" className="mt-[8px]">Model</Label>
        {p.saran.length > 1 && <Segmen pilihan={[[p.saran[0], 'Hemat'], [p.saran[1], 'Lebih kuat']]} nilai={model} onPilih={setModel} />}
        <Isian id="model" autoComplete="off" value={model} onChange={(e) => setModel(e.target.value)} />
      </div>
      <p className="text-[14px] leading-[20px] text-muted">
        Foto nota dikirim ke {p.nama}, pihak di luar rumah. Biayanya ditagih {p.nama} ke pemilik API key.
        {p.catatan && ` ${p.catatan}`}
      </p>
      {p.akhirKunci && <button type="button" onClick={onHapus} className="h-[48px] text-[16px] font-bold text-danger">Hapus API key</button>}
    </Lembar>
  );
}
