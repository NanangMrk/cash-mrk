import { useState } from 'react';
import { pesanGalat, setup } from '../api.ts';
import { Isian, IsianSandi, Label, LayarFormulir, Peringatan } from '../komponen/Formulir.tsx';
import { ZoneJudul } from '../komponen/Zone.tsx';
import type { Server, Sesi } from '../simpanan.ts';

/** Hanya tampil di web saat server belum punya akun sama sekali. */
export function LayarSetup({ server, onMasuk }: { server: Server; onMasuk: (s: Sesi) => void }) {
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [pesan, setPesan] = useState('');
  const [sibuk, setSibuk] = useState(false);

  async function kirim() {
    setSibuk(true);
    setPesan('');
    try {
      onMasuk(await setup(server, { name, username, password }));
    } catch (e) {
      setPesan(pesanGalat(e));
      setSibuk(false);
    }
  }

  return (
    <LayarFormulir
      tombol={sibuk ? 'Sebentar…' : 'Buat akun'} mati={sibuk} onKirim={kirim}
      zone={<ZoneJudul judul="Siapa adminnya?">Akun pertama mengelola anggota lain. Halaman ini hanya muncul sekali.</ZoneJudul>}
    >
      <Label htmlFor="nama">Nama</Label>
      <Isian id="nama" autoCapitalize="words" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
      <Label htmlFor="usr" className="mt-[8px]">Username</Label>
      <Isian id="usr" autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} />
      <Label htmlFor="pwd" className="mt-[8px]">Password</Label>
      <IsianSandi id="pwd" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
      {pesan ? <Peringatan>{pesan}</Peringatan>
        : <p className="text-[14px] leading-[20px] text-muted">Minimal 8 huruf.</p>}
    </LayarFormulir>
  );
}
