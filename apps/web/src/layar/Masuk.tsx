import { useState } from 'react';
import { login, pesanGalat } from '../api.ts';
import { Isian, IsianSandi, Label, LayarFormulir, Peringatan } from '../komponen/Formulir.tsx';
import { RakCelengan } from '../komponen/RakCelengan.tsx';
import { TombolKembali } from '../komponen/TombolKembali.tsx';
import { Zone } from '../komponen/Zone.tsx';
import type { Server, Sesi } from '../simpanan.ts';

type Props = {
  server: Server;
  pesanAwal?: string;
  isiAwal?: { username: string; password: string };
  onKembali?: () => void;
  onMasuk: (s: Sesi) => void;
};

export function LayarMasuk({ server, pesanAwal = '', isiAwal, onKembali, onMasuk }: Props) {
  const [username, setUsername] = useState(isiAwal?.username ?? '');
  const [password, setPassword] = useState(isiAwal?.password ?? '');
  const [pesan, setPesan] = useState(pesanAwal);
  const [sibuk, setSibuk] = useState(false);

  async function masuk() {
    if (!username.trim() || !password) return setPesan('Isi username dan password dulu.');
    setSibuk(true);
    try {
      onMasuk(await login(server, username, password));
    } catch (e) {
      setPesan(pesanGalat(e));
    } finally {
      setSibuk(false);
    }
  }

  return (
    <LayarFormulir
      tombol={sibuk ? 'Sebentar…' : 'Masuk'}
      mati={sibuk}
      onKirim={masuk}
      zone={
        <Zone tinggi={260}>
          <div className="flex h-[56px] items-center px-[16px]">
            {onKembali && <TombolKembali onClick={onKembali} />}
          </div>
          <div className="relative h-[204px] px-[16px]">
            <h1 className="w-[210px] text-[34px] leading-[42px] font-extrabold tracking-[-0.03em]">Siapa yang masuk?</h1>
            <p className="mt-[10px] flex items-center gap-[6px] text-[14px] leading-[20px] font-bold text-primary">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="flex-none">
                <path d="M5 12.5l4.5 4.5L19 7.5" />
              </svg>
              Tersambung
            </p>
            <div className="max-w-[190px] text-[14px] leading-[20px] break-all text-muted">{new URL(server.url).host}</div>
            <div className="absolute right-[16px] bottom-[30px] w-[158px]">
              <RakCelengan hewan={['ayam']} ukuran={124} tumpang={8} />
            </div>
          </div>
        </Zone>
      }
    >
      <Label htmlFor="usr">Username</Label>
      <Isian id="usr" autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} />
      <Label htmlFor="pwd" className="mt-[8px]">Password</Label>
      <IsianSandi id="pwd" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
      {pesan && <Peringatan>{pesan}</Peringatan>}
      <p className="mt-[4px] text-[14px] leading-[20px] text-muted">
        Cukup sekali. Kamu tetap masuk sampai menekan Keluar.
      </p>
    </LayarFormulir>
  );
}
