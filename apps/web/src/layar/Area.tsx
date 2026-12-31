import { Capacitor } from '@capacitor/core';
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { denganIsi, dihapus, gabung, kirimAntrean, teksSinkron, type Antre, type IsiCatatan, type Sinkron, type StatusServer } from '../antrean.ts';
import { Ditolak, panggil as panggilApi, pesanGalat, SesiBerakhir, TidakTerjangkau, type Panggil } from '../api.ts';
import { hariIni, tanggalPendek, uraikan, type Data, type Transaksi } from '../catatan.ts';
import { Lembar, Panel } from '../komponen/Lembar.tsx';
import { Peringatan } from '../komponen/Formulir.tsx';
import { DenganMenu, LayarUtama, TAB, type Tab } from '../komponen/LayarUtama.tsx';
import { Zone, ZoneJudul } from '../komponen/Zone.tsx';
import { useMinLebar } from '../lebar.ts';
import { uuid } from '../uuid.ts';
import { bacaAntrean, bacaData, bacaSemuaNota, bersihkanNota, catatNota, hapusLokal, simpanData, tandaiAnggaran, ubahAntre, ubahNota, type Tersimpan } from '../lokal.ts';
import { kecilkan, ringkasNota, type HasilNota, type Nota } from '../nota.ts';
import type { Sesi, User } from '../simpanan.ts';
import { hitungAnggaran, peringatanBaru, tandaAnggaran, type Peringatan as PeringatanAnggaran } from '../anggaran.ts';
import { menunggu, pengingat, teksJatuh, uraikanJadwal, type JatuhTempo } from '../berulang.ts';
import { aturPengingat, dengarNotifikasi, kirimNotifikasi } from '../notifikasi.ts';
import { LayarAkun } from './Akun.tsx';
import { LayarAnggota, LayarDetailAnggota, LayarTambahAnggota } from './Anggota.tsx';
import { KartuPeringatan, LayarAnggaran } from './Anggaran.tsx';
import { LayarAwalBulan } from './AwalBulan.tsx';
import { LayarBeranda } from './Beranda.tsx';
import { unduhApk, versiBaru } from '../rilis.ts';
import { LayarBackup } from './Backup.tsx';
import { LayarBerulang, LembarKonfirmasi } from './Berulang.tsx';
import { LayarDompet, LayarUbahDompet } from './Dompet.tsx';
import { FormCatatan } from './FormCatatan.tsx';
import { LayarFoto, LayarMembaca } from './FotoNota.tsx';
import { LayarGantiPassword } from './GantiPassword.tsx';
import { LayarKategori } from './Kategori.tsx';
import { AlurKetik, type Isi } from './Ketik.tsx';
import { DaftarItem, LayarPeriksa, LayarTercatat } from './PeriksaNota.tsx';
import type { SaringLaporan } from '../laporan.ts';
import { LayarLaporan } from './Laporan.tsx';
import { LayarPembaca } from './Pembaca.tsx';
import { LayarTerhapus } from './Terhapus.tsx';
import { IsiRincian, LayarRincian, LayarTransaksi } from './Transaksi.tsx';

const APK = Capacitor.isNativePlatform();
const dengarHash = (f: () => void) => {
  addEventListener('hashchange', f);
  return () => removeEventListener('hashchange', f);
};
const buka = (rute: string) => { location.hash = rute; };
const ganti = (rute: string) => location.replace(`#${rute}`);
const kembali = () => history.back();

type Kabar = { teks: string; urungkan?: string };

/** Menunggu hasil baca, lalu memeriksanya. */
function AlurNota({ nota, menunggu, onManual, ...p }: { nota: Nota; menunggu: boolean; onManual: () => Promise<void> } & Omit<React.ComponentProps<typeof LayarPeriksa>, 'nota'>) {
  const [periksa, setPeriksa] = useState(nota.siap);
  if (nota.siap && (periksa || !nota.hasil)) return <LayarPeriksa nota={nota} {...p} />;
  return (
    <LayarMembaca
      gambar={<img src={nota.foto} alt="Foto nota" className="max-h-full max-w-full rounded-[4px] object-contain shadow-[0_18px_40px_rgba(0,0,0,0.35)]" />}
      hasil={nota.hasil} selesai={nota.siap} menunggu={menunggu} onKembali={p.onKembali} onManual={onManual} onPeriksa={() => setPeriksa(true)}
    />
  );
}

/** Foto dan isi nota dari catatan yang sudah tersimpan. */
function LembarNota({ id, lokal, panggil, onTutup }: { id: string; lokal?: Nota; panggil: Panggil; onTutup: () => void }) {
  const [isi, setIsi] = useState<{ foto: string; hasil?: HasilNota | null } | undefined>(lokal);
  const [pesan, setPesan] = useState('');
  useEffect(() => {
    if (!isi) panggil<{ foto: string; hasil: HasilNota | null }>(`nota/${id}/foto`).then(setIsi, (e) => {
      if (!(e instanceof SesiBerakhir)) setPesan(e instanceof Ditolak ? e.message : 'Foto nota ada di server, jadi hanya bisa dilihat saat tersambung.');
    });
  }, [id]);
  return (
    <Lembar judul="Foto nota" onTutup={onTutup}>
      {pesan ? <Peringatan>{pesan}</Peringatan> : isi ? <img src={isi.foto} alt="Foto nota" className="w-full rounded-[16px]" /> : <div role="status" className="flex h-[240px] items-center justify-center rounded-[16px] bg-line font-semibold text-muted">Mengambil foto…</div>}
      {isi?.hasil && <DaftarItem hasil={isi.hasil} />}
    </Lembar>
  );
}

/** Layar setelah masuk. Rute memakai hash supaya tombol kembali HP dan browser berfungsi. */
export function Area({ sesi, onBerakhir, onPindahIsi, onUser, onKeluar, onGantiServer }: {
  sesi: Sesi; onBerakhir: () => void; /** Backup dari server lain dipulihkan, jadi harus masuk lagi. */ onPindahIsi: (serverId: string) => void; onUser: (u: User) => void; onKeluar: () => void; onGantiServer?: () => void;
}) {
  const rute = useSyncExternalStore(dengarHash, () => location.hash.slice(1));
  const [status, setStatus] = useState<StatusServer>('Memeriksa…');
  const [server, setServer] = useState<Tersimpan>();
  const [antrean, setAntrean] = useState<Antre[]>([]);
  const [nota, setNota] = useState<Nota[]>([]);
  const [lihatNota, setLihatNota] = useState<string>();
  const [menyeret, setMenyeret] = useState(false);
  const pilihBerkas = useRef<HTMLInputElement>(null);
  const sedangDibaca = useRef(new Set<string>());
  const [kabar, setKabar] = useState<Kabar>();
  const [hapus, setHapus] = useState<Transaksi>();
  const [saringLaporan, setSaringLaporan] = useState<SaringLaporan>({}); // di sini supaya tetap ada setelah kembali dari satu catatan
  const [peringatan, setPeringatan] = useState<PeringatanAnggaran[]>([]);
  const [konfirmasi, setKonfirmasi] = useState<JatuhTempo>();
  const [mencatat, setMencatat] = useState(false);
  const giliran = useRef<{ jalan?: Promise<void>; tunggu?: Promise<void> }>({});
  const terpasang = useRef(false);
  const lebar = useMinLebar(768);
  const tabel = useMinLebar(1024);
  const berpanel = useMinLebar(1200);

  const panggil = useMemo<Panggil>(() => async (jalur, isi) => {
    try {
      return await panggilApi(sesi, jalur, isi);
    } catch (e) {
      if (e instanceof SesiBerakhir) onBerakhir();
      throw e;
    }
  }, [sesi, onBerakhir]);

  const pemilik = `${sesi.serverId}/${sesi.user.username}`;
  const data = useMemo(() => server && gabung(server.data, antrean), [server, antrean]);
  const belum = antrean.filter((a) => !a.terkirim);
  const sinkron: Sinkron = { status, belum: belum.length, ditolak: belum.filter((a) => a.ditolak).length, waktu: server?.waktu, nota: nota.filter((n) => !n.dicatat).length };

  const muatNota = useCallback(async () => {
    const isi = await bacaSemuaNota(pemilik);
    if (terpasang.current) setNota(isi);
    return isi;
  }, [pemilik]);

  /** false kalau fotonya sudah tidak ada di mana-mana. */
  const kirimFoto = useCallback(async (id: string) => {
    if ((await panggil<{ ada: boolean }>(`nota/${id}`)).ada) return true;
    const n = (await bacaSemuaNota(pemilik)).find((x) => x.id === id);
    if (n) await panggil('nota', { id, foto: n.foto });
    return !!n;
  }, [panggil, pemilik]);

  /** Mengirim antrean, lalu mengambil data terbaru. */
  const jalankan = useCallback(async () => {
    const muatAntrean = async () => {
      const isi = await bacaAntrean(pemilik);
      if (terpasang.current) setAntrean(isi);
      return isi;
    };
    try {
      const [didahului] = await kirimAntrean(await muatAntrean(), ubahAntre, panggil, kirimFoto);
      if (didahului && terpasang.current) setKabar({ teks: `Sudah dicatat ${didahului} lebih dulu, jadi catatanmu tidak ditambahkan.` });
      const sampai = (await bacaAntrean(pemilik)).filter((a) => a.terkirim);
      const baru: Tersimpan = { data: await panggil<Data>('data'), waktu: new Date().toISOString() };
      if (!terpasang.current) return;
      await simpanData(pemilik, baru);
      // Baru dibuang setelah data yang memuatnya tersimpan. Yang diubah lagi sementara itu tetap di antrean.
      for (const { id, versi } of sampai) await ubahAntre(id, (x) => (x?.terkirim && x.versi === versi ? undefined : x));
      await bersihkanNota(pemilik);
      const sisa = await bacaAntrean(pemilik);
      await muatNota();
      if (!terpasang.current) return;
      setServer(baru);
      setAntrean(sisa);
      onUser(baru.data.user);
      setStatus('Tersambung');
    } catch (e) {
      if (!terpasang.current || e instanceof SesiBerakhir) return;
      setStatus('Offline');
      await muatAntrean().catch(() => {});
    }
  }, [panggil, pemilik, onUser, kirimFoto, muatNota]);

  /** Satu per satu. Yang dipanggil saat sedang berjalan menunggu giliran, jadi datanya pasti lebih baru dari panggilan itu. */
  const segarkan = useCallback((): Promise<void> => {
    const g = giliran.current;
    if (!g.jalan) return g.jalan = jalankan().finally(() => { g.jalan = undefined; });
    return g.tunggu ??= g.jalan.then(() => { g.tunggu = undefined; return segarkan(); });
  }, [jalankan]);

  useEffect(() => {
    terpasang.current = true;
    // Data terakhir di perangkat tampil dulu, tanpa menunggu server.
    void Promise.all([bacaData(pemilik), bacaAntrean(pemilik), muatNota()]).then(([d, a]) => {
      if (!terpasang.current) return;
      setServer((x) => x ?? d);
      setAntrean(a);
    }).catch(() => {}).then(segarkan);
    void navigator.storage?.persist?.();
    const saatTampil = () => { if (!document.hidden) void segarkan(); };
    document.addEventListener('visibilitychange', saatTampil);
    addEventListener('online', saatTampil);
    return () => {
      terpasang.current = false;
      document.removeEventListener('visibilitychange', saatTampil);
      removeEventListener('online', saatTampil);
    };
  }, [segarkan, pemilik, muatNota]);
  const perluCoba = status === 'Offline' || sinkron.belum > sinkron.ditolak;
  useEffect(() => {
    if (!perluCoba) return;
    const t = setInterval(() => { if (!document.hidden) void segarkan(); }, 15_000);
    return () => clearInterval(t);
  }, [perluCoba, segarkan]);

  // Nota baru dibaca begitu tersambung, terpisah dari antrean supaya catatan lain tidak ikut menunggu.
  const bisaBaca = status === 'Tersambung' && server?.data.bacaNota;
  useEffect(() => {
    if (!bisaBaca) return;
    for (const { id } of nota.filter((n) => !n.siap && !sedangDibaca.current.has(n.id))) void (async () => {
      sedangDibaca.current.add(id);
      const selesai = (hasil?: HasilNota | null) => ubahNota(pemilik, id, (n) => (n && !n.siap ? { ...n, siap: true, ...(hasil ? { hasil } : { gagal: true }) } : n));
      try {
        await kirimFoto(id);
        await selesai((await panggil<{ hasil: HasilNota | null }>(`nota/${id}/baca`, {})).hasil);
      } catch (e) {
        if (e instanceof Ditolak) await selesai().catch(() => {});
        else if (!(e instanceof SesiBerakhir) && terpasang.current) setStatus('Offline'); // dicoba lagi setelah tersambung
      } finally {
        sedangDibaca.current.delete(id);
      }
      await muatNota().catch(() => {});
    })();
  }, [bisaBaca, nota, kirimFoto, muatNota, panggil, pemilik]);

  // Diperiksa setiap datanya berubah, jadi catatan sendiri langsung dihitung dan catatan anggota lain saat sinkron.
  useEffect(() => {
    if (!data) return;
    const { baris } = hitungAnggaran(data);
    const tanda = tandaAnggaran(baris);
    if (tanda.length) void tandaiAnggaran(pemilik, data.periode.nama, tanda).then((baru) => {
      const isi = peringatanBaru(baris, baru);
      if (!isi.length) return;
      if (terpasang.current) setPeringatan((x) => [...x.filter((p) => !isi.some((b) => b.baris.kategori.id === p.baris.kategori.id)), ...isi]);
      return kirimNotifikasi(isi, 'anggaran');
    }).catch(() => {}); // tanpa penyimpanan atau notifikasi, angkanya tetap terlihat di layar Anggaran
  }, [data, pemilik]);
  useEffect(() => { if (data) aturPengingat(pengingat(data, hariIni())); }, [data]);
  useEffect(() => () => aturPengingat([]), []); // Keluar atau sesi diakhiri: HP ini berhenti mengingatkan
  useEffect(() => dengarNotifikasi(buka), []);
  useEffect(() => { if (rute === 'anggaran') setPeringatan((x) => (x.length ? [] : x)); }, [rute, peringatan]);

  /** Foto disimpan di perangkat dulu, jadi tidak hilang walau aplikasinya ditutup. */
  async function terimaFoto(berkas: Blob) {
    const id = uuid();
    let foto: string;
    try {
      foto = await kecilkan(berkas);
    } catch {
      return setKabar({ teks: 'Fotonya tidak bisa dibuka. Coba foto lain, ya.' });
    }
    try {
      await ubahNota(pemilik, id, () => ({ id, dibuat: new Date().toISOString(), foto, siap: !server?.data.bacaNota }));
      await muatNota();
    } catch {
      return setKabar({ teks: 'Penyimpanan di perangkat ini bermasalah, fotonya belum tersimpan. Coba lagi.' });
    }
    setKabar(undefined);
    if (rute === 'foto') ganti(`nota/${id}`);
    else buka(`nota/${id}`);
  }
  async function simpanNota(isi: Isi) {
    const { id, ...x } = isi;
    try {
      await catatNota({ id, notaId: id, pemilik, dibuat: new Date().toISOString(), isi: { ...x, nominal: Number(x.nominal) } as IsiCatatan, versi: 1 });
      setAntrean(await bacaAntrean(pemilik));
      await muatNota();
    } catch {
      throw new Ditolak('Penyimpanan di perangkat ini bermasalah, catatannya belum tersimpan. Coba lagi.');
    }
    void segarkan();
    navigator.vibrate?.(20);
    ganti(`tercatat/${id}`);
  }

  /** Menulis ke antrean, menampilkannya, lalu mengirim tanpa ditunggu. */
  async function keAntrean(id: string, ubah: (lama?: Antre) => Antre | undefined) {
    let lama;
    try {
      lama = await ubahAntre(id, ubah);
      setAntrean(await bacaAntrean(pemilik));
    } catch {
      throw new Ditolak('Penyimpanan di perangkat ini bermasalah, catatannya belum tersimpan. Coba lagi.');
    }
    void segarkan();
    return lama;
  }
  async function simpan({ id, ...x }: Isi, mengubah: boolean) {
    const isi = { ...x, nominal: Number(x.nominal) } as IsiCatatan;
    if (!mengubah) await keAntrean(id, (a) => (a ? denganIsi(a, isi) : { id, pemilik, dibuat: new Date().toISOString(), isi, versi: 1 }));
    else if (!(await keAntrean(id, (a) => a && denganIsi(a, isi)))) {
      try {
        await panggil(`transaksi/${id}`, isi);
      } catch (e) {
        throw e instanceof TidakTerjangkau ? new Ditolak('Catatan ini sudah ada di server, jadi hanya bisa diubah saat tersambung.') : e;
      }
    }
    navigator.vibrate?.(20);
  }
  async function hapusCatatan(id: string) {
    if (!(await keAntrean(id, (a) => a && dihapus(a)))) await panggil(`transaksi/${id}/hapus`, {});
  }

  // Memilih baris lain di tabel tidak menggulir halaman ke atas.
  useEffect(() => { scrollTo(0, 0); }, [tabel && rute.startsWith('transaksi') ? 'transaksi' : lebar && rute.startsWith('laporan') ? 'laporan' : rute]);
  useEffect(() => { setHapus(undefined); setLihatNota(undefined); setKonfirmasi(undefined); }, [rute]);
  useEffect(() => {
    if (!kabar) return;
    const t = setTimeout(() => setKabar(undefined), 6000);
    return () => clearTimeout(t);
  }, [kabar]);

  async function urungkan(id: string) {
    try {
      await hapusCatatan(id);
      setKabar({ teks: 'Catatan dibatalkan.' });
      void segarkan();
    } catch (e) {
      if (!(e instanceof SesiBerakhir)) setKabar({ teks: pesanGalat(e), urungkan: id });
    }
  }
  const onFoto = () => {
    setKabar(undefined);
    if (lebar) pilihBerkas.current?.click();
    else buka('foto');
  };
  const onKetik = () => {
    setKabar(undefined);
    if (lebar) setMencatat(true);
    else buka('ketik');
  };

  useEffect(() => {
    if (!lebar) return;
    const tekan = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.repeat || e.isComposing || document.querySelector('dialog[open]')) return;
      if (e.key === 'Escape' && berpanel && /^(transaksi|laporan)\//.test(rute)) return kembali();
      const mengetik = e.target instanceof HTMLElement && e.target.matches('input, textarea, select');
      if (e.key.toLowerCase() !== 'n' || e.ctrlKey || e.metaKey || e.altKey || mengetik || !data || /^(ketik|foto|nota|tercatat)/.test(rute)) return;
      e.preventDefault(); // supaya "n" tidak ikut terketik di dialognya
      onKetik();
    };
    addEventListener('keydown', tekan);
    return () => removeEventListener('keydown', tekan);
  });

  // Nota diseret ke halaman mana saja di laptop.
  const bisaSeret = lebar && !!data;
  useEffect(() => {
    if (!bisaSeret) return;
    const berisiBerkas = (e: DragEvent) => !!e.dataTransfer?.types.includes('Files');
    const atas = (e: DragEvent) => { if (berisiBerkas(e)) { e.preventDefault(); setMenyeret(!document.querySelector('dialog[open]')); } };
    const pergi = (e: DragEvent) => { if (!e.relatedTarget) setMenyeret(false); };
    const lepas = (e: DragEvent) => {
      if (!berisiBerkas(e)) return;
      e.preventDefault(); // tanpa ini browser membuka fotonya dan meninggalkan aplikasi
      setMenyeret(false);
      const f = e.dataTransfer!.files[0];
      if (f && !document.querySelector('dialog[open]')) void terimaFoto(f);
    };
    addEventListener('dragover', atas);
    addEventListener('dragleave', pergi);
    addEventListener('drop', lepas);
    return () => { removeEventListener('dragover', atas); removeEventListener('dragleave', pergi); removeEventListener('drop', lepas); };
  });

  function layar(d: Data) {
    const [awal, id = '', sub] = rute.split('/');
    const utama = { onFoto, onKetik };
    const umum = { data: d, panggil, onSimpan: simpan, onSegar: segarkan, onKembali: kembali, onLihatNota: setLihatNota };
    if (awal === 'foto') return <LayarFoto onFoto={terimaFoto} onKembali={kembali} />;
    if (awal === 'nota') {
      const n = nota.find((x) => x.id === id && !x.dicatat);
      if (!n) return <ZoneJudul judul="Nota ini sudah tidak ada" onKembali={kembali}>Mungkin sudah dicatat atau dibuang.</ZoneJudul>;
      return (
        <AlurNota
          key={id} nota={n} data={d} menunggu={status === 'Offline'} panggil={panggil} onSegar={segarkan} onKembali={kembali} onSimpan={simpanNota}
          onManual={async () => { await ubahNota(pemilik, id, (x) => x && { ...x, siap: true }); await muatNota(); }}
          onBuang={async () => { await ubahNota(pemilik, id, () => undefined); void panggil(`nota/${id}/buang`, {}).catch(() => {}); /* kalau gagal, server membuangnya sendiri setelah 30 hari */ kembali(); await muatNota(); setKabar({ teks: 'Foto nota dibuang.' }); }}
        />
      );
    }
    if (awal === 'tercatat') {
      const t = d.transaksi.find((x) => x.id === id);
      const dompet = d.dompet.find((x) => x.id === t?.dompetId);
      const b = t && t.tanggal >= d.periode.mulai && t.tanggal <= d.periode.selesai ? hitungAnggaran(d).baris.find((x) => x.kategori.id === t.kategoriId) : undefined;
      if (t && dompet) return (
        <LayarTercatat
          sisa={b && { nominal: b.batas - b.terpakai, persen: b.persen }}
          toko={t.catatan} dompet={dompet} lain={d.dompet.filter((x) => !x.arsip && x !== dompet)} nominal={t.nominal}
          kategori={d.kategori.find((k) => k.id === t.kategoriId)} onSelesai={kembali} onFotoLagi={() => { if (lebar) pilihBerkas.current?.click(); else ganti('foto'); }}
        />
      );
    }
    if (awal === 'ketik') return (
      <AlurKetik
        {...umum} langkah={id ? 'apa' : 'berapa'} onBuka={buka}
        onTersimpan={(baru) => { history.go(-2); setKabar({ teks: 'Tersimpan', urungkan: baru }); void segarkan(); }}
      />
    );
    if (awal === 'transaksi' && id) {
      const t = d.transaksi.find((x) => x.id === id);
      if (!t) return <ZoneJudul judul="Catatan ini sudah tidak ada" onKembali={kembali} />;
      const boleh = t.milikku || d.user.role === 'admin';
      const setelahUbah = () => { kembali(); setKabar({ teks: 'Perubahan tersimpan' }); void segarkan(); };
      if (lebar) {
        const Wadah = berpanel ? Panel : Lembar;
        const onHapus = boleh ? () => setHapus(t) : undefined;
        return (
          <LayarTransaksi
            {...utama} data={d} terpilih={id} onBuka={(r) => (r === rute ? kembali() : location.replace(`#${r}`))}
            panel={!boleh || t.jenis === 'sesuaikan'
              ? <Wadah key={id} judul={uraikan(t, d).nominal} onTutup={kembali}><IsiRincian t={t} data={d} onHapus={onHapus} onLihatNota={setLihatNota} /></Wadah>
              : <FormCatatan key={id} wadah={Wadah} {...umum} lama={t} onTutup={kembali} onHapus={onHapus} onTersimpan={setelahUbah} />}
          />
        );
      }
      if (!boleh || t.jenis === 'sesuaikan') return <LayarRincian t={t} data={d} onKembali={kembali} onHapus={boleh ? () => setHapus(t) : undefined} onLihatNota={setLihatNota} />;
      return (
        <AlurKetik
          key={id} {...umum} lama={t} langkah={sub ? 'berapa' : 'apa'} onBuka={buka} onHapus={() => setHapus(t)}
          onTersimpan={setelahUbah}
        />
      );
    }
    if (awal === 'transaksi') return <LayarTransaksi {...utama} data={d} onBuka={buka} />;
    if (awal === 'laporan') return (
      <LayarLaporan
        data={d} panggil={panggil} onAnggaran={() => buka('anggaran')} saring={saringLaporan} onSaring={setSaringLaporan} kategoriId={id} onBuka={buka} onKembali={kembali} onLihatNota={setLihatNota}
        onKategori={(k) => (k === id ? kembali() : id ? ganti(`laporan/${k}`) : buka(`laporan/${k}`))}
      />
    );
    if (awal === 'anggaran') return <LayarAnggaran {...umum} />;
    if (awal === 'berulang') return <LayarBerulang {...umum} onKonfirmasi={setKonfirmasi} />;
    if (awal === 'dompet' && id) return <LayarUbahDompet key={id} id={id} {...umum} />;
    if (awal === 'dompet') return <LayarDompet data={d} onBuka={buka} onKembali={kembali} />;
    if (awal === 'kategori') return <LayarKategori {...umum} />;
    if (awal === 'awal-bulan' && d.user.role === 'admin') return (
      <LayarAwalBulan {...umum} onTersimpan={(mulai) => { kembali(); setKabar({ teks: `Tersimpan. Berlaku mulai ${tanggalPendek(mulai)}.` }); void segarkan(); }} />
    );
    if (awal === 'baca-nota' && d.user.role === 'admin') return <LayarPembaca {...umum} />;
    if (awal === 'terhapus' && d.user.role === 'admin') return (
      <LayarTerhapus {...umum} onPulih={() => { setKabar({ teks: 'Catatan dipulihkan.' }); void segarkan(); }} />
    );
    const ingat = ringkasNota(nota.filter((n) => !n.dicatat));
    const baru = versiBaru(d.apk);
    const tunggu = menunggu(d, hariIni());
    const u = tunggu[0] && uraikanJadwal(tunggu[0].jadwal, d);
    return (
      <LayarBeranda
        {...utama} data={d} sinkron={sinkron} onBuka={buka}
        pemberitahuan={[
          ...(baru ? [{ judul: `Versi ${baru} tersedia`, keterangan: 'Pasang di atas yang ini', ikon: 'internet-pulsa' as const, tombol: 'Unduh', onClick: () => unduhApk(sesi.url) }] : []),
          ...(ingat ? [{ ...ingat, ikon: 'belanja-dapur' as const, tombol: 'Buka', onClick: () => buka(`nota/${ingat.id}`) }] : []),
          ...(tunggu.length > 1 ? [{ judul: `${tunggu.length} menunggu konfirmasi`, keterangan: `${u.judul}, ${teksJatuh(tunggu[0].tanggal, hariIni())}, dan lainnya`, ikon: u.kategori?.ikon ?? 'lain-lain' as const, tombol: 'Buka', onClick: () => buka('berulang') }] : []),
          ...(tunggu.length === 1 ? [{ judul: `${u.judul}, ${teksJatuh(tunggu[0].tanggal, hariIni())}`, keterangan: u.uang, ikon: u.kategori?.ikon ?? 'lain-lain' as const, onClick: () => setKonfirmasi(tunggu[0]) }] : []),
        ]}
      />
    );
  }

  function isi() {
    if (rute === 'password') return (
      <LayarGantiPassword panggil={panggil} onKembali={kembali} onSelesai={() => { kembali(); setKabar({ teks: 'Password sudah diganti. Perangkat lain sudah keluar.' }); }} />
    );
    if (rute === 'anggota') return <LayarAnggota panggil={panggil} onKembali={kembali} onBuka={buka} />;
    if (rute === 'anggota/tambah') return <LayarTambahAnggota panggil={panggil} onKembali={kembali} />;
    if (rute.startsWith('anggota/')) return <LayarDetailAnggota id={rute.slice(8)} panggil={panggil} onKembali={kembali} />;
    if (rute === 'backup' && sesi.user.role === 'admin') return (
      <LayarBackup
        panggil={panggil} url={sesi.url} onKembali={kembali}
        onPulih={(h) => {
          if (!h.tetapMasuk) return onPindahIsi(h.serverId);
          setKabar({ teks: `Backup dipulihkan, ${h.catatan} catatan.` });
          void segarkan();
        }}
      />
    );
    if (rute === 'akun') return <LayarAkun apk={APK ? versiBaru(data?.apk) : data?.apk} sesi={sesi} sinkron={sinkron} onPeriksa={() => { setStatus('Memeriksa…'); void segarkan(); }} onBuka={buka} onGantiServer={onGantiServer} onKeluar={() => { terpasang.current = false; void hapusLokal(pemilik).catch(() => {}).then(onKeluar); }} />;
    if (data) return layar(data);
    return (
      <LayarUtama tab={TAB.some(([r]) => r === rute) ? rute as Tab : ''}>
        <div className="min-h-0 flex-1">
          <Zone tinggi={358}>
            {status === 'Offline' && (
              <div className="flex h-full flex-col items-start justify-center gap-[8px] px-[16px]">
                <p role="alert" className="text-[16px] leading-[24px] font-semibold">Server tidak terjangkau. Pastikan HP di WiFi yang sama atau cek alamatnya di Akun.</p>
                <button type="button" onClick={segarkan} className="h-[48px] font-bold text-primary">Coba lagi</button>
              </div>
            )}
          </Zone>
          <div aria-hidden className="mx-auto flex max-w-[480px] flex-col gap-[14px] px-[16px] pt-[24px]">
            {[0, 1, 2].map((i) => <div key={i} className="h-[48px] rounded-[16px] bg-line" />)}
          </div>
        </div>
      </LayarUtama>
    );
  }

  return (
    <>
      <DenganMenu rute={rute} admin={sesi.user.role === 'admin'} status={status === 'Offline' || sinkron.ditolak ? teksSinkron(sinkron) : undefined}>{isi()}</DenganMenu>
      <input
        ref={pilihBerkas} type="file" accept="image/*" hidden aria-label="Pilih foto nota"
        onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void terimaFoto(f); }}
      />
      {menyeret && (
        <div className="pointer-events-none fixed inset-[16px] z-20 flex items-center justify-center rounded-[40px] border-4 border-dashed border-primary bg-zone/95 text-[26px] font-extrabold">Lepaskan foto nota di sini</div>
      )}
      {lihatNota && <LembarNota key={lihatNota} id={lihatNota} lokal={nota.find((n) => n.id === lihatNota)} panggil={panggil} onTutup={() => setLihatNota(undefined)} />}
      {konfirmasi && data && (
        <LembarKonfirmasi
          x={konfirmasi} data={data} onTutup={() => setKonfirmasi(undefined)}
          onCatat={async (isi) => { await simpan(isi, false); setKonfirmasi(undefined); setKabar({ teks: 'Tersimpan', urungkan: isi.id }); }}
          onLewati={async () => {
            await panggil(`berulang/${konfirmasi.jadwal.id}/lewati`, { jatuhTempo: konfirmasi.tanggal });
            setKonfirmasi(undefined);
            setKabar({ teks: `${uraikanJadwal(konfirmasi.jadwal, data).judul} dilewati untuk kali ini.` });
            void segarkan();
          }}
        />
      )}
      {mencatat && data && (
        <FormCatatan
          data={data} panggil={panggil} onSimpan={simpan} onSegar={segarkan} onTutup={() => setMencatat(false)}
          onTersimpan={(baru) => { setMencatat(false); setKabar({ teks: 'Tersimpan', urungkan: baru }); void segarkan(); }}
        />
      )}
      {peringatan[0] && !/^(ketik|foto|nota|tercatat|anggaran)/.test(rute) && (
        <KartuPeringatan key={peringatan[0].judul} p={peringatan[0]} onLihat={() => buka('anggaran')} onTutup={() => setPeringatan((x) => x.slice(1))} />
      )}
      {kabar && (
        <div className="muncul fixed inset-x-0 bottom-[calc(156px+var(--bawah))] z-5 md:bottom-[100px] lg:bottom-[28px] md:left-[88px] lg:left-[232px] mx-auto w-full max-w-[480px] px-[16px]">
          <div role="status" className="flex min-h-[56px] items-center gap-[12px] rounded-[28px] bg-ink py-[4px] pr-[8px] pl-[20px] text-[14px] leading-[20px] font-semibold text-white">
            <span className="min-w-0 flex-1 py-[8px]">{kabar.teks}</span>
            {kabar.urungkan && <button type="button" onClick={() => urungkan(kabar.urungkan!)} className="h-[48px] flex-none px-[12px] font-bold text-zone">Urungkan</button>}
          </div>
        </div>
      )}
      {hapus && (
        <Lembar
          judul="Hapus catatan ini?" tombol="Hapus" bahaya onTutup={() => setHapus(undefined)}
          onSetuju={async () => { await hapusCatatan(hapus.id); kembali(); setKabar({ teks: 'Catatan dihapus.' }); void segarkan(); }}
        >
          <p className="text-[16px] leading-[24px]">Saldo dompetnya ikut kembali seperti sebelum dicatat.</p>
        </Lembar>
      )}
    </>
  );
}
