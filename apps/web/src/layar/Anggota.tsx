import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { pesanGalat, SesiBerakhir, type Panggil } from '../api.ts';
import { Isian, IsianSandi, Label, LayarFormulir, Peringatan } from '../komponen/Formulir.tsx';
import { BarisMenu, Kartu } from '../komponen/Kartu.tsx';
import { Lembar } from '../komponen/Lembar.tsx';
import { TombolTanahLiat } from '../komponen/TombolTanahLiat.tsx';
import { ZoneJudul } from '../komponen/Zone.tsx';
import { namaPerangkat, terakhirAktif } from '../perangkat.ts';
import { namaPeran } from './Akun.tsx';

type Perangkat = { id: string; name: string; lastActiveAt: string; ini: boolean };
export type Anggota = {
  id: string; name: string; username: string; role: string; active: boolean; saya: boolean; perangkat: Perangkat[];
};

function useAnggota(panggil: Panggil) {
  const [anggota, setAnggota] = useState<Anggota[]>();
  const [pesan, setPesan] = useState('');
  const muat = useCallback(async () => {
    setPesan('');
    try {
      setAnggota((await panggil<{ anggota: Anggota[] }>('anggota')).anggota);
    } catch (e) {
      if (!(e instanceof SesiBerakhir)) setPesan(pesanGalat(e));
    }
  }, [panggil]);
  useEffect(() => { void muat(); }, [muat]);
  return { anggota, pesan, muat };
}

export const Gagal = ({ pesan, onUlang }: { pesan: string; onUlang: () => void }) => (
  <>
    <Peringatan>{pesan}</Peringatan>
    <button type="button" onClick={onUlang} className="h-[48px] text-[16px] font-bold text-primary">Coba lagi</button>
  </>
);

export const Isi = ({ children }: { children: ReactNode }) => (
  <div className="mx-auto flex w-full max-w-[480px] flex-1 flex-col gap-[12px] px-[16px] pt-[24px] pb-[calc(12px+var(--bawah))]">{children}</div>
);

export function LayarAnggota({ panggil, onKembali, onBuka }: {
  panggil: Panggil; onKembali: () => void; onBuka: (rute: string) => void;
}) {
  const { anggota, pesan, muat } = useAnggota(panggil);
  return (
    <div className="flex min-h-dvh flex-col">
      <ZoneJudul judul="Siapa saja di sini?" onKembali={onKembali} />
      <Isi>
        {pesan && <Gagal pesan={pesan} onUlang={muat} />}
        {anggota && (
          <Kartu>
            {anggota.map((a) => (
              <BarisMenu
                key={a.id} judul={a.saya ? `${a.name} (kamu)` : a.name} onClick={() => onBuka(`anggota/${a.id}`)}
                keterangan={`${namaPeran(a.role)} · ${!a.active ? 'Nonaktif' : a.perangkat.length ? `${a.perangkat.length} perangkat` : 'Belum masuk'}`}
              />
            ))}
          </Kartu>
        )}
        <div className="sticky bottom-0 mt-auto flex bg-bg pt-[12px]">
          <TombolTanahLiat type="button" onClick={() => onBuka('anggota/tambah')}>Tambah anggota</TombolTanahLiat>
        </div>
      </Isi>
    </div>
  );
}

export function LayarTambahAnggota({ panggil, onKembali }: { panggil: Panggil; onKembali: () => void }) {
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('anggota');
  const [pesan, setPesan] = useState('');
  const [sibuk, setSibuk] = useState(false);

  async function simpan() {
    setSibuk(true);
    setPesan('');
    try {
      await panggil('anggota', { name, username, password, role });
      onKembali();
    } catch (e) {
      if (!(e instanceof SesiBerakhir)) setPesan(pesanGalat(e));
      setSibuk(false);
    }
  }

  return (
    <LayarFormulir
      tombol={sibuk ? 'Sebentar…' : 'Simpan'} mati={sibuk} onKirim={simpan}
      zone={<ZoneJudul judul="Siapa yang ditambah?" onKembali={onKembali} />}
    >
      <Label htmlFor="nama">Nama</Label>
      <Isian id="nama" autoCapitalize="words" autoComplete="off" value={name} onChange={(e) => setName(e.target.value)} />
      <Label htmlFor="usr" className="mt-[8px]">Username</Label>
      <Isian id="usr" autoComplete="off" value={username} onChange={(e) => setUsername(e.target.value)} />
      <Label htmlFor="pwd" className="mt-[8px]">Password</Label>
      <IsianSandi id="pwd" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
      <p className="text-[14px] leading-[20px] text-muted">Minimal 8 huruf. Bisa diganti sendiri oleh pemilik akun.</p>
      <fieldset className="mt-[8px]">
        <legend className="mb-[8px] text-[14px] leading-[20px] font-bold">Peran</legend>
        <Kartu>
          {[['anggota', 'Mencatat, dan mengubah catatannya sendiri'], ['admin', 'Mengelola semuanya, termasuk akun']].map(([nilai, arti]) => (
            <label key={nilai} className="flex min-h-[60px] cursor-pointer items-center gap-[12px] px-[16px] py-[10px]">
              <input type="radio" name="peran" value={nilai} checked={role === nilai} onChange={() => setRole(nilai)} className="size-[20px] flex-none accent-primary" />
              <span>
                <span className="block text-[16px] leading-[22px] font-bold">{namaPeran(nilai)}</span>
                <span className="block text-[14px] leading-[20px] text-muted">{arti}</span>
              </span>
            </label>
          ))}
        </Kartu>
      </fieldset>
      {pesan && <Peringatan>{pesan}</Peringatan>}
    </LayarFormulir>
  );
}

export function LayarDetailAnggota({ id, panggil, onKembali }: { id: string; panggil: Panggil; onKembali: () => void }) {
  const { anggota, pesan, muat } = useAnggota(panggil);
  const [lembar, setLembar] = useState<'password' | 'aktif' | Perangkat>();
  const [password, setPassword] = useState('');
  const a = anggota?.find((x) => x.id === id);
  const tutup = () => { setLembar(undefined); setPassword(''); };
  const lakukan = async (jalur: string, data: object) => {
    await panggil(jalur, data);
    tutup();
    await muat();
  };

  return (
    <div className="flex min-h-dvh flex-col">
      <ZoneJudul judul={a?.name ?? 'Anggota'} onKembali={onKembali}>
        {a && `${namaPeran(a.role)} · ${a.username}${a.active ? '' : ' · Nonaktif'}`}
      </ZoneJudul>
      <Isi>
        {pesan && <Gagal pesan={pesan} onUlang={muat} />}
        {anggota && !a && <Peringatan>Akun ini tidak ditemukan.</Peringatan>}
        {a && (
          <>
            <h2 className="text-[14px] leading-[20px] font-bold">Perangkat yang masuk</h2>
            {a.perangkat.length ? (
              <Kartu>
                {a.perangkat.map((p) => (
                  <div key={p.id} className="flex min-h-[60px] items-center gap-[12px] py-[10px] pr-[4px] pl-[16px]">
                    <div className="min-w-0 flex-1">
                      <div className="text-[16px] leading-[22px] font-bold break-words">{namaPerangkat(p.name)}</div>
                      <div className="text-[14px] leading-[20px] text-muted">{p.ini ? 'Perangkat ini' : terakhirAktif(p.lastActiveAt)}</div>
                    </div>
                    {!p.ini && (
                      <button type="button" aria-label={`Cabut ${namaPerangkat(p.name)}`} onClick={() => setLembar(p)} className="h-[48px] flex-none px-[12px] text-[14px] font-bold text-danger -outline-offset-2">Cabut</button>
                    )}
                  </div>
                ))}
              </Kartu>
            ) : <p className="text-[16px] leading-[24px] text-muted">Belum ada perangkat yang masuk.</p>}
            {!a.saya && (
              <>
                <Kartu><BarisMenu judul="Reset password" keterangan="Kalau pemiliknya lupa" onClick={() => setLembar('password')} /></Kartu>
                <button type="button" onClick={() => setLembar('aktif')} className={`mt-auto h-[48px] text-[16px] font-bold ${a.active ? 'text-danger' : 'text-primary'}`}>
                  {a.active ? 'Nonaktifkan akun' : 'Aktifkan lagi'}
                </button>
              </>
            )}
          </>
        )}
      </Isi>

      {a && lembar === 'password' && (
        <Lembar judul={`Password baru untuk ${a.name}`} tombol="Simpan" onTutup={tutup} onSetuju={() => lakukan(`anggota/${id}/password`, { password })}>
          <Label htmlFor="pwd">Password baru</Label>
          <IsianSandi id="pwd" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          <p className="text-[14px] leading-[20px] text-muted">Minimal 8 huruf. Semua perangkat {a.name} akan keluar.</p>
        </Lembar>
      )}
      {a && lembar === 'aktif' && (
        <Lembar
          judul={a.active ? `Nonaktifkan ${a.name}?` : `Aktifkan ${a.name} lagi?`} tombol={a.active ? 'Nonaktifkan' : 'Aktifkan'}
          bahaya={a.active} onTutup={tutup} onSetuju={() => lakukan(`anggota/${id}/aktif`, { active: !a.active })}
        >
          <p className="text-[16px] leading-[24px]">
            {a.active ? 'Semua perangkatnya keluar dan tidak bisa masuk lagi. Catatannya tetap ada.' : 'Ia bisa masuk lagi dengan password yang sama.'}
          </p>
        </Lembar>
      )}
      {a && typeof lembar === 'object' && (
        <Lembar judul={`Cabut ${namaPerangkat(lembar.name)}?`} tombol="Cabut" bahaya onTutup={tutup} onSetuju={() => lakukan(`perangkat/${lembar.id}/cabut`, {})}>
          <p className="text-[16px] leading-[24px]">Perangkat itu keluar dan harus masuk lagi dengan password.</p>
        </Lembar>
      )}
    </div>
  );
}
