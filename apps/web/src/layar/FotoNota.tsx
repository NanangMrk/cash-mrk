import { Capacitor, SystemBars, SystemBarsStyle } from '@capacitor/core';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { rupiah } from '../catatan.ts';
import { Celengan } from '../komponen/Celengan.tsx';
import { Ikon } from '../komponen/Ikon.tsx';
import { TombolKembali } from '../komponen/TombolKembali.tsx';
import { TombolTanahLiat } from '../komponen/TombolTanahLiat.tsx';
import { Kawung } from '../komponen/Zone.tsx';
import { ketajaman, type HasilNota } from '../nota.ts';

/** Jam dan baterai HP menjadi putih selama layar gelap tampil. */
function useLatarGelap() {
  useEffect(() => {
    const pasang = (gelap: boolean) => {
      document.body.classList.toggle('gelap', gelap);
      if (Capacitor.isNativePlatform()) void SystemBars.setStyle({ style: gelap ? SystemBarsStyle.Dark : SystemBarsStyle.Light }).catch(() => {});
    };
    pasang(true);
    return () => pasang(false);
  }, []);
}

const SUDUT = ['top-0 left-0 border-t-4 border-l-4 rounded-tl-[16px]', 'top-0 right-0 border-t-4 border-r-4 rounded-tr-[16px]',
  'bottom-0 left-0 border-b-4 border-l-4 rounded-bl-[16px]', 'right-0 bottom-0 border-r-4 border-b-4 rounded-br-[16px]'];

/** Latar gelap, bingkai panduan, dan lembar di bawah. `latar`: kamera, sampai ke belakang judul. */
function LayarBingkai({ judul, latar, isi, menyapu, onKembali, children }: {
  judul: string; latar?: ReactNode; isi?: ReactNode; menyapu?: boolean; onKembali: () => void; children: ReactNode;
}) {
  useLatarGelap();
  return (
    <div className="relative h-dvh min-h-[560px] overflow-hidden bg-primary-dark">
      <Kawung warna="#FFFFFF" />
      {latar}
      <div className="relative mt-(--atas) flex h-[56px] items-center px-[16px] text-white">
        <TombolKembali onClick={onKembali} />
        <h1 aria-live="polite" className="text-[20px] leading-[28px] font-bold">{judul}</h1>
      </div>
      <div className="absolute inset-x-[36px] top-[calc(72px+var(--atas))] bottom-[calc(276px+var(--bawah))] mx-auto flex max-w-[420px] items-center justify-center">
        {isi}
        {SUDUT.map((x) => <span key={x} aria-hidden className={`absolute size-[34px] border-white ${x}`} />)}
        {menyapu && <div aria-hidden className="sapu absolute inset-x-[6px] top-1/2 h-[4px] rounded-[2px] bg-[#F8C14A] shadow-[0_0_24px_8px_rgba(248,193,74,0.55)]" />}
      </div>
      <div className="absolute inset-x-0 bottom-0 h-[calc(246px+var(--bawah))] rounded-t-[40px] bg-bg">
        <div className="mx-auto flex h-full max-w-[480px] flex-col px-[16px] pt-[24px] pb-[calc(12px+var(--bawah))]">{children}</div>
      </div>
    </div>
  );
}

const TombolKecil = ({ ikon, nyala, ...p }: { ikon: 'galeri' | 'lampu'; nyala?: boolean; children: string; onClick?: () => void; disabled?: boolean }) => (
  <button
    type="button" disabled={p.disabled} aria-pressed={nyala} onClick={p.onClick}
    className={`flex h-[64px] min-w-[72px] flex-col items-center justify-center gap-[4px] text-[14px] font-semibold disabled:opacity-40 ${nyala ? 'text-primary' : ''}`}
  >
    <Ikon nama={ikon} />{p.children}
  </button>
);

/** Bagian video yang terlihat (object-cover), supaya hasil fotonya sama dengan yang dilihat. Diambil yang paling tajam dari lima gambar, karena tangan goyang. */
async function potret(v: HTMLVideoElement) {
  const skala = Math.max(v.clientWidth / v.videoWidth, v.clientHeight / v.videoHeight);
  const [l, t] = [v.clientWidth / skala, v.clientHeight / skala];
  let [k, tajam] = [undefined as HTMLCanvasElement | undefined, -1];
  for (let i = 0; i < 5 && v.videoWidth; i++) {
    if (i) await new Promise((r) => { setTimeout(r, 100); });
    const baru = document.createElement('canvas');
    baru.width = Math.round(l);
    baru.height = Math.round(t);
    const c = baru.getContext('2d', { willReadFrequently: true })!;
    c.drawImage(v, (v.videoWidth - l) / 2, (v.videoHeight - t) / 2, l, t, 0, 0, baru.width, baru.height);
    const sisi = Math.min(700, baru.width, baru.height);
    const n = ketajaman(c.getImageData((baru.width - sisi) >> 1, (baru.height - sisi) >> 1, sisi, sisi));
    if (n > tajam) [k, tajam] = [baru, n];
  }
  return new Promise<Blob | null>((ya) => { if (k) k.toBlob(ya, 'image/jpeg', 0.95); else ya(null); });
}

/** Tanpa izin kamera, atau di browser lewat http://IP, tombol merah membuka kamera bawaan HP. `contoh`: gambar untuk pratinjau. */
export function LayarFoto({ contoh, onFoto, onKembali }: { contoh?: ReactNode; onFoto: (foto: Blob) => Promise<void>; onKembali: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const kamera = useRef<HTMLInputElement>(null);
  const galeri = useRef<HTMLInputElement>(null);
  const [keadaan, setKeadaan] = useState<'membuka' | 'siap' | 'tidak ada'>('membuka');
  const [lampu, setLampu] = useState<boolean>(); // undefined: HP ini tidak bisa menyalakannya dari sini
  const [sibuk, setSibuk] = useState(false);
  const [tampil, setTampil] = useState(!document.hidden);
  const jalur = useRef<MediaStreamTrack>(undefined);

  useEffect(() => {
    const ubah = () => setTampil(!document.hidden);
    document.addEventListener('visibilitychange', ubah);
    return () => document.removeEventListener('visibilitychange', ubah);
  }, []);
  // Kamera dilepas saat layar ditutup atau aplikasi ke belakang.
  useEffect(() => {
    if (contoh || !tampil) return;
    if (!navigator.mediaDevices?.getUserMedia) return setKeadaan('tidak ada');
    let batal = false;
    let aliran: MediaStream | undefined;
    navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 2560 }, height: { ideal: 1440 } } }).then(async (s) => {
      aliran = s;
      if (batal) return s.getTracks().forEach((t) => t.stop());
      jalur.current = s.getVideoTracks()[0];
      setLampu((jalur.current.getCapabilities?.() as { torch?: boolean } | undefined)?.torch ? false : undefined);
      video.current!.srcObject = s;
      await video.current!.play();
      if (!batal) setKeadaan('siap');
    }).catch(() => { if (!batal) setKeadaan('tidak ada'); });
    return () => {
      batal = true;
      aliran?.getTracks().forEach((t) => t.stop());
      setKeadaan('membuka');
    };
  }, [tampil, contoh]);

  async function pakai(ambil: Blob | undefined | Promise<Blob | null>) {
    if (!ambil || sibuk) return;
    setSibuk(true);
    try {
      const foto = await ambil;
      if (foto) await onFoto(foto);
    } finally { setSibuk(false); }
  }
  async function nyalakan() {
    try {
      await jalur.current?.applyConstraints({ advanced: [{ torch: !lampu } as MediaTrackConstraintSet] });
      setLampu(!lampu);
    } catch { setLampu(undefined); }
  }
  const berkas = (e: React.ChangeEvent<HTMLInputElement>) => { void pakai(e.target.files?.[0]); e.target.value = ''; };

  return (
    <LayarBingkai
      judul="Foto nota" onKembali={onKembali}
      latar={!contoh && (
        <div className={`absolute inset-x-0 top-0 bottom-[calc(206px+var(--bawah))] ${keadaan === 'siap' ? '' : 'invisible'}`}>
          <video ref={video} muted playsInline aria-hidden className="size-full object-cover" />
          <div className="absolute inset-x-0 top-0 h-[calc(96px+var(--atas))] bg-linear-to-b from-black/60 to-transparent" />
        </div>
      )}
      isi={contoh ? <div className="-rotate-4">{contoh}</div> : keadaan === 'tidak ada' && (
        <p className="max-w-[260px] text-center text-[16px] leading-[24px] font-semibold text-white">Ketuk tombol merah untuk membuka kamera HP, atau pilih foto dari galeri.</p>
      )}
    >
      <p role="status" className="text-center text-[16px] leading-[24px] font-semibold">{sibuk ? 'Tahan sebentar…' : 'Paskan nota di dalam bingkai'}</p>
      <div className="my-auto grid grid-cols-[1fr_auto_1fr] items-center justify-items-center">
        <TombolKecil ikon="galeri" onClick={() => galeri.current?.click()}>Galeri</TombolKecil>
        <button
          type="button" aria-label="Ambil foto" disabled={sibuk || (!contoh && keadaan === 'membuka')}
          onClick={() => { if (keadaan === 'siap') void pakai(potret(video.current!)); else kamera.current?.click(); }}
          className="size-[92px] rounded-[46px] border-5 border-primary bg-bg p-[5px] disabled:opacity-50"
        >
          <span className="block size-full rounded-[40px] bg-[#EE6247]" />
        </button>
        <TombolKecil ikon="lampu" nyala={lampu} disabled={!contoh && lampu === undefined} onClick={nyalakan}>Lampu</TombolKecil>
      </div>
      <input ref={kamera} type="file" accept="image/*" capture="environment" hidden aria-label="Kamera HP" onChange={berkas} />
      <input ref={galeri} type="file" accept="image/*" hidden aria-label="Galeri" onChange={berkas} />
    </LayarBingkai>
  );
}

/** `hasil` diisi begitu terbaca; `selesai` menandai semuanya sudah ada. `menunggu`: difoto saat offline. */
export function LayarMembaca({ gambar, hasil, selesai, menunggu, onKembali, onManual, onPeriksa }: {
  gambar: ReactNode; hasil?: Partial<HasilNota>; selesai?: boolean; menunggu?: boolean; onKembali: () => void; onManual: () => void; onPeriksa: () => void;
}) {
  const baris: [string, string | undefined][] = [
    ['Toko', hasil && (hasil.toko?.replace(/^toko\s+/i, '') ?? 'Belum jelas')],
    ['Isi nota', hasil?.item && `${hasil.item.length} item`],
    ['Total', hasil && 'total' in hasil ? (hasil.total ? rupiah(hasil.total) : 'Belum jelas') : undefined],
  ];
  return (
    <LayarBingkai judul={selesai ? 'Ketemu!' : menunggu ? 'Foto tersimpan' : 'Membaca nota…'} isi={gambar} menyapu={!selesai && !menunggu} onKembali={onKembali}>
      <div className="flex items-center gap-[16px]">
        <div className={`pb-[4px] ${selesai || menunggu ? '' : 'bob'}`}><Celengan hewan="ayam" ukuran={104} /></div>
        {menunggu
          ? <p className="flex-1 text-[16px] leading-[24px] font-semibold">Lagi offline. Notanya dibaca nanti saat tersambung, lalu muncul di Beranda untuk diperiksa.</p>
          : (
            <dl className="flex min-w-0 flex-1 flex-col gap-[6px]">
              {baris.map(([label, nilai]) => (
                <div key={label} className={`flex justify-between gap-[8px] text-[16px] leading-[26px] ${nilai ? '' : 'text-muted'}`}>
                  <dt className="flex-none font-medium">{label}</dt><dd className="truncate font-bold">{nilai ?? '…'}</dd>
                </div>
              ))}
            </dl>
          )}
      </div>
      <div className="mt-auto flex gap-[12px]">
        {menunggu && <TombolTanahLiat type="button" onClick={onKembali}>Oke</TombolTanahLiat>}
        {selesai
          ? <TombolTanahLiat type="button" onClick={onPeriksa}>Periksa hasilnya</TombolTanahLiat>
          : <TombolTanahLiat type="button" kedua onClick={onManual}>Isi manual saja</TombolTanahLiat>}
      </div>
    </LayarBingkai>
  );
}
