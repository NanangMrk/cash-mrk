import { useState } from 'react';
import type { Sinkron } from '../antrean.ts';
import { jamSinkron } from '../catatan.ts';
import { BarisMenu, Kartu } from '../komponen/Kartu.tsx';
import { Lembar } from '../komponen/Lembar.tsx';
import { LayarUtama } from '../komponen/LayarUtama.tsx';
import { Zone } from '../komponen/Zone.tsx';
import { unduhApk, VERSI } from '../rilis.ts';
import type { Sesi } from '../simpanan.ts';

export const namaPeran = (role: string) => (role === 'admin' ? 'Admin' : 'Anggota');

export function LayarAkun({ sesi, sinkron, apk, onPeriksa, onBuka, onGantiServer, onKeluar }: {
  sesi: Sesi; sinkron: Sinkron; /** Versi APK yang bisa diunduh. Di aplikasi hanya diisi kalau lebih baru. */ apk?: string | null;
  onPeriksa: () => void; onBuka: (rute: string) => void; onGantiServer?: () => void; onKeluar: () => void;
}) {
  const [keluar, setKeluar] = useState(false);
  const [aplikasi, setAplikasi] = useState(false);
  const hilang = [sinkron.belum && `${sinkron.belum} catatan belum terkirim`, sinkron.nota && `${sinkron.nota} nota belum dicatat`].filter(Boolean).join(' dan ');
  return (
    <LayarUtama tab="akun">
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
      <Zone>
        <div className="px-[16px] pt-[28px] pb-[32px]">
          <div className="text-[16px] leading-[24px] font-bold text-primary">Akun</div>
          <h1 className="mt-[4px] text-[34px] leading-[42px] font-extrabold tracking-[-0.03em] break-words">{sesi.user.name}</h1>
          <div className="mt-[4px] text-[14px] leading-[20px] text-muted">
            {namaPeran(sesi.user.role)}{sesi.user.username && ` · ${sesi.user.username}`}
          </div>
        </div>
      </Zone>
      <div className="mx-auto flex w-full max-w-[480px] flex-1 flex-col gap-[12px] px-[16px] pt-[24px] pb-[12px]">
        <Kartu>
          <div className="flex items-center gap-[12px] py-[10px] pr-[4px] pl-[16px]">
            <div className="min-w-0 flex-1">
              <div role="status" className="text-[16px] leading-[22px] font-bold">{sinkron.status}{sinkron.belum > 0 && ` · ${sinkron.belum} belum terkirim`}</div>
              <div className="text-[14px] leading-[20px] break-all text-muted">{sesi.url}</div>
              {sinkron.waktu && <div className="text-[14px] leading-[20px] text-muted">Sinkron terakhir {jamSinkron(sinkron.waktu)}</div>}
            </div>
            <button type="button" onClick={onPeriksa} className="h-[48px] flex-none px-[12px] text-[14px] font-bold text-primary -outline-offset-2">Cek lagi</button>
          </div>
          {onGantiServer && <BarisMenu judul="Ganti alamat server" onClick={onGantiServer} />}
        </Kartu>
        <Kartu>
          <BarisMenu judul="Dompet" onClick={() => onBuka('dompet')} />
          <BarisMenu judul="Kategori" onClick={() => onBuka('kategori')} />
          <BarisMenu judul="Transaksi berulang" keterangan="Tagihan dan gaji yang rutin" onClick={() => onBuka('berulang')} />
          {sesi.user.role === 'admin' && <BarisMenu judul="Awal bulan" keterangan="Tanggal mulai menghitung bulan baru" onClick={() => onBuka('awal-bulan')} />}
          {sesi.user.role === 'admin' && <BarisMenu judul="Baca nota" keterangan="Dibaca AI atau diisi sendiri" onClick={() => onBuka('baca-nota')} />}
          {sesi.user.role === 'admin' && <BarisMenu judul="Transaksi terhapus" keterangan="Bisa dipulihkan selama 30 hari" onClick={() => onBuka('terhapus')} />}
        </Kartu>
        <Kartu>
          <BarisMenu judul="Ganti password" onClick={() => onBuka('password')} />
          {sesi.user.role === 'admin' && <BarisMenu judul="Anggota" keterangan="Akun keluarga dan perangkatnya" onClick={() => onBuka('anggota')} />}
          {sesi.user.role === 'admin' && <BarisMenu judul="Backup" keterangan="Salinan harian catatan dan foto" onClick={() => onBuka('backup')} />}
        </Kartu>
        {apk && <Kartu><BarisMenu judul={`Aplikasi Android ${apk}`} keterangan="Unduh dan pasang di HP" onClick={() => setAplikasi(true)} /></Kartu>}
        <button type="button" onClick={() => setKeluar(true)} className="mt-auto h-[48px] flex-none text-[16px] font-bold text-danger">Keluar</button>
        <p className="flex-none text-center text-[14px] leading-[20px] text-muted">Versi {VERSI}</p>
      </div>
      </div>
      {aplikasi && apk && (
        <Lembar judul={`Pasang aplikasi ${apk}`} tombol="Unduh" onTutup={() => setAplikasi(false)} onSetuju={async () => { unduhApk(sesi.url); setAplikasi(false); }}>
          <ol className="flex list-decimal flex-col gap-[8px] pl-[20px] text-[16px] leading-[24px]">
            <li>Buka halaman ini dari HP Android, lalu tekan Unduh.</li>
            <li>Buka berkasnya. Kalau diminta, izinkan pemasangan dari browser itu.</li>
            <li>Kalau aplikasinya sudah ada, pasang langsung di atasnya. Jangan dihapus dulu, supaya tetap masuk dan catatan yang belum terkirim tidak hilang.</li>
          </ol>
        </Lembar>
      )}
      {keluar && (
        <Lembar judul="Keluar dari perangkat ini?" tombol={hilang ? 'Tetap keluar' : 'Keluar'} bahaya onTutup={() => setKeluar(false)} onSetuju={async () => onKeluar()}>
          {hilang && <p className="text-[16px] leading-[24px] font-bold">Ada {hilang}. Kalau keluar sekarang, {sinkron.nota ? 'semuanya' : 'catatan itu'} hilang.</p>}
          <p className="text-[16px] leading-[24px]">Untuk membuka lagi, kamu perlu mengisi username dan password.</p>
        </Lembar>
      )}
    </LayarUtama>
  );
}
