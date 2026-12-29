import type { ReactNode } from 'react';
import { Ikon } from './Ikon.tsx';
import { Celengan } from './Celengan.tsx';
import { TombolTanahLiat } from './TombolTanahLiat.tsx';

export const TAB = [['', 'Beranda', 'beranda'], ['transaksi', 'Transaksi', 'transaksi'], ['laporan', 'Laporan', 'laporan'], ['akun', 'Akun', 'akun']] as const;
export type Tab = (typeof TAB)[number][0];

const TabBar = ({ aktif }: { aktif: Tab }) => (
  <nav aria-label="Menu utama" className="h-[calc(64px+var(--bawah))] flex-none border-t border-line bg-surface px-[8px] pb-(--bawah) md:hidden">
    <div className="mx-auto grid h-full max-w-[480px] grid-cols-[repeat(4,minmax(0,1fr))]">
      {TAB.map(([rute, nama, ikon]) => (
        <a
          key={rute} href={`#${rute}`} aria-current={rute === aktif ? 'page' : undefined}
          className={`flex flex-col items-center justify-center gap-[2px] text-[12px] leading-[16px] ${rute === aktif ? 'font-bold text-primary' : 'font-semibold text-muted'}`}
        >
          <span className={`flex h-[32px] w-[56px] items-center justify-center rounded-[16px] ${rute === aktif ? 'bg-zone' : ''}`}><Ikon nama={ikon} /></span>
          {nama}
        </a>
      ))}
    </div>
  </nav>
);

const MENU = [...TAB, ['anggota', 'Admin', 'admin']] as const;

/** Menu yang menyala untuk rute itu, termasuk layar di dalamnya. */
function menuAktif(rute: string) {
  const awal = rute.split('/')[0];
  if (['', 'ketik', 'foto', 'nota', 'tercatat'].includes(awal)) return '';
  if (awal === 'anggaran') return 'laporan';
  return MENU.some(([r]) => r === awal) ? awal : 'akun';
}

/** Mulai 768 px, menu pindah ke samping: ikon dan label sampai 1023, lebar penuh mulai 1024. */
export const DenganMenu = ({ rute, admin, status, children }: { rute: string; admin: boolean; status?: string; children: ReactNode }) => (
  <div className="md:flex">
    <nav
      aria-label="Menu samping"
      className="sticky top-0 hidden h-dvh flex-col gap-[4px] overflow-y-auto border-r-[1.5px] border-line bg-surface px-[8px] pt-[calc(28px+var(--atas))] pb-[28px] md:flex md:flex-[0_0_88px] lg:flex-[1_0_232px] lg:px-[16px]"
    >
      <div aria-hidden className="flex flex-none items-center justify-center gap-[10px] pb-[20px] text-[20px] font-extrabold text-primary lg:justify-start lg:px-[8px]">
        <Celengan hewan="ayam" ukuran={44} /><span className="hidden lg:inline">cash-mrk</span>
      </div>
      {MENU.filter(([r]) => admin || r !== 'anggota').map(([r, nama, ikon]) => {
        const nyala = r === menuAktif(rute);
        return (
          <a
            key={r} href={`#${r}`} aria-current={nyala ? 'page' : undefined}
            className={`flex h-[60px] flex-none flex-col items-center justify-center gap-[2px] rounded-[24px] text-[12px] font-bold lg:h-[48px] lg:flex-row lg:justify-start lg:gap-[12px] lg:px-[16px] lg:text-[16px] ${nyala ? 'bg-zone text-primary' : ''}`}
          >
            <Ikon nama={ikon} />{nama}
          </a>
        );
      })}
      {status && <p role="status" className="mt-auto pt-[12px] text-center text-[14px] leading-[20px] font-bold text-muted lg:px-[16px] lg:text-left">{status}</p>}
    </nav>
    <div className="min-w-0 md:flex-[999_1_560px]">{children}</div>
  </div>
);

/** Layar dengan tab bar. Isinya digulir sendiri, tombol mencatat dan tab bar tetap di bawah. */
export const LayarUtama = ({ tab, onFoto, onKetik, garis, children }: {
  tab: Tab; onFoto?: () => void; onKetik?: () => void; garis?: boolean; children: ReactNode;
}) => (
  <div className="flex h-dvh flex-col">
    {children}
    {onKetik && (
      <div className={`flex-none ${garis ? 'border-t border-line' : ''}`}>
        <div className="mx-auto flex max-w-[480px] gap-[12px] px-[16px] pt-[10px] pb-[14px]">
          <TombolTanahLiat type="button" onClick={onFoto}><Ikon nama="foto" />Foto nota</TombolTanahLiat>
          <TombolTanahLiat type="button" kedua lebar={118} onClick={onKetik}><Ikon nama="tambah" ukuran={22} tebal={2.6} />Ketik</TombolTanahLiat>
        </div>
      </div>
    )}
    <TabBar aktif={tab} />
  </div>
);

export const Kepala = ({ judul, kiri, children }: { judul: string; kiri?: ReactNode; children?: ReactNode }) => (
  <div className="flex h-[56px] flex-none items-center px-[16px]">
    <div className="flex min-w-0 flex-1 items-center">
      {kiri}
      <h1 className="text-[20px] leading-[28px] font-bold">{judul}</h1>
    </div>
    {children}
  </div>
);
