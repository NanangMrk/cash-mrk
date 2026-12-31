import { Capacitor } from '@capacitor/core';
import { useCallback, useEffect, useState } from 'react';
import { cekServer, panggil } from './api.ts';
import { Area } from './layar/Area.tsx';
import { LayarMasuk } from './layar/Masuk.tsx';
import { LayarServer } from './layar/Server.tsx';
import { LayarSetup } from './layar/Setup.tsx';
import { bacaServer, bacaSesi, hapusSesi, simpanServer, simpanSesi, type Server, type Sesi, type User } from './simpanan.ts';

const APK = Capacitor.isNativePlatform();

type Keadaan =
  | { layar: 'memuat' }
  | { layar: 'gagal'; pesan: string }
  | { layar: 'server'; link: string }
  | { layar: 'setup'; server: Server }
  | { layar: 'masuk'; server: Server; pesan?: string }
  | { layar: 'tersambung'; sesi: Sesi };

/** Kembali ke layar pertama tanpa menambah riwayat. */
const rutePertama = () => history.replaceState(null, '', location.pathname);

export function App() {
  const [k, setK] = useState<Keadaan>({ layar: 'memuat' });

  const mulai = useCallback(async () => {
    setK({ layar: 'memuat' });
    rutePertama();
    let sesi, server;
    try {
      [sesi, server] = await Promise.all([bacaSesi(), bacaServer()]);
    } catch {
      // Jangan dianggap keluar: datanya masih ada, hanya belum bisa dibuka.
      return setK({ layar: 'gagal', pesan: 'Data masuk di perangkat ini belum bisa dibuka.' });
    }
    if (sesi) return setK({ layar: 'tersambung', sesi });
    if (APK) return setK(server ? { layar: 'masuk', server } : { layar: 'server', link: '' });
    // Di browser, servernya sudah pasti: yang mengirim halaman ini.
    try {
      const { server: ini, perluSetup } = await cekServer(location.origin);
      setK({ layar: perluSetup ? 'setup' : 'masuk', server: ini });
    } catch {
      setK({ layar: 'gagal', pesan: 'Server tidak terjangkau.' });
    }
  }, []);
  useEffect(() => { void mulai(); }, [mulai]);

  async function tersambung(server: Server) {
    await simpanServer(server);
    const lama = await bacaSesi();
    // Alamat berubah tetapi servernya sama: sesi dipertahankan.
    if (lama?.serverId === server.serverId) await masuk({ ...lama, url: server.url });
    else setK({ layar: 'masuk', server });
  }

  async function masuk(sesi: Sesi) {
    await simpanSesi(sesi);
    setK({ layar: 'tersambung', sesi });
  }

  const berakhir = useCallback(async (pesan?: string) => {
    const server = await bacaServer();
    await hapusSesi();
    rutePertama();
    if (server) setK({ layar: 'masuk', server, pesan });
    else void mulai();
  }, [mulai]);
  const sesiHabis = useCallback(() => void berakhir('Sesi di perangkat ini sudah diakhiri. Masuk lagi, ya.'), [berakhir]);

  const segarkanUser = useCallback((user: User) => setK((lama) => {
    if (lama.layar !== 'tersambung' || JSON.stringify(lama.sesi.user) === JSON.stringify(user)) return lama;
    const sesi = { ...lama.sesi, user };
    void simpanSesi(sesi);
    return { layar: 'tersambung', sesi };
  }), []);

  async function masukBaru(s: Sesi) {
    await simpanServer({ url: s.url, serverId: s.serverId });
    await masuk(s);
  }

  switch (k.layar) {
    case 'setup': return <LayarSetup server={k.server} onMasuk={masukBaru} />;
    case 'memuat': return null;
    case 'gagal': return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-[12px] p-[16px] text-center">
        <p role="alert">{k.pesan}</p>
        <button type="button" className="h-[48px] px-[24px] font-bold text-primary" onClick={mulai}>Coba lagi</button>
      </div>
    );
    case 'server': return <LayarServer awal={k.link} onTersambung={tersambung} />;
    case 'masuk': return (
      <LayarMasuk
        server={k.server} pesanAwal={k.pesan}
        onKembali={APK ? () => setK({ layar: 'server', link: k.server.url }) : undefined}
        onMasuk={masukBaru}
      />
    );
    case 'tersambung': return (
      <Area
        sesi={k.sesi} onBerakhir={sesiHabis} onUser={segarkanUser}
        onPindahIsi={async (serverId) => {
          // ID server ikut dari backup-nya, jadi yang tersimpan di sini harus diganti juga.
          await simpanServer({ url: k.sesi.url, serverId });
          await berakhir('Backup sudah dipulihkan. Masuk dengan akun dari backup itu.');
        }}
        onKeluar={() => {
          // Keluar tetap berhasil walau server mati; tokennya hilang dari perangkat ini.
          void panggil(k.sesi, 'logout', {}).catch(() => {});
          void berakhir();
        }}
        onGantiServer={APK ? () => setK({ layar: 'server', link: k.sesi.url }) : undefined}
      />
    );
  }
}
