import { CapacitorHttp } from '@capacitor/core';
import type { Server, Sesi } from './simpanan.ts';

/** `status` terisi bila ada yang menjawab, tetapi jawabannya bukan dari aplikasi yang sehat. */
export class TidakTerjangkau extends Error {
  status?: number;
  constructor(status?: number) { super(); this.status = status; }
}
export class SesiBerakhir extends Error {}
/** Server menjawab dan menolak. `message` siap ditampilkan. */
export class Ditolak extends Error {
  status?: number;
  constructor(pesan: string, status?: number) { super(pesan); this.status = status; }
}

export const pesanGalat = (e: unknown) =>
  e instanceof Ditolak ? e.message : 'Server tidak terjangkau. Pastikan HP di WiFi yang sama atau cek alamatnya.';

/** Di APK lewat HTTP native (bebas aturan CORS dan konten campuran), di web memakai fetch biasa. */
async function minta(url: string, method: 'GET' | 'POST', opsi: { token?: string; data?: object } = {}) {
  const batas = url.includes('/api/backup') ? 120_000 : url.includes('/api/nota') ? 60_000 : 15_000; // foto besar, dan membacanya butuh waktu
  try {
    const { status, data } = await CapacitorHttp.request({
      url,
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(opsi.token && { Authorization: `Bearer ${opsi.token}` }),
      },
      data: opsi.data,
      connectTimeout: 8000,
      readTimeout: batas,
      webFetchExtra: { signal: AbortSignal.timeout(batas) }, // dua batas di atas hanya berlaku di APK
    });
    return { status, data };
  } catch {
    throw new TidakTerjangkau();
  }
}

export async function cekServer(url: string): Promise<{ server: Server; perluSetup: boolean }> {
  const { status, data } = await minta(`${url}/api/health`, 'GET');
  if (status !== 200 || data?.app !== 'cashflow' || !data.serverId) throw new TidakTerjangkau();
  return { server: { url, serverId: data.serverId }, perluSetup: data.perluSetup === true };
}

async function mulaiSesi(server: Server, jalur: string, isi: object): Promise<Sesi> {
  const { status, data } = await minta(`${server.url}/api/${jalur}`, 'POST', {
    data: { ...isi, perangkat: navigator.userAgent },
  });
  if (status === 200 && data?.token) return { ...server, token: data.token, user: data.user };
  if (status === 401) throw new Ditolak('Username atau password salah.');
  if (data?.pesan) throw new Ditolak(data.pesan);
  if (status === 400) throw new Ditolak('Isi username dan password dulu.');
  throw new TidakTerjangkau();
}

export const login = (server: Server, username: string, password: string) =>
  mulaiSesi(server, 'login', { username, password });
export const setup = (server: Server, isi: { name: string; username: string; password: string }) =>
  mulaiSesi(server, 'setup', isi);

/** Hanya 401 dari server yang sama yang mengakhiri sesi. Jawaban lain dianggap gangguan jaringan. */
export const sesiBerakhir = (status: number, data: unknown, serverId: string) =>
  status === 401 && (data as { serverId?: string } | null)?.serverId === serverId;

/** Memanggil API sebagai pengguna yang sudah masuk. Tanpa `data` berarti membaca. */
export type Panggil = <T = unknown>(jalur: string, data?: object) => Promise<T>;

export async function panggil<T>(sesi: Sesi, jalur: string, isi?: object): Promise<T> {
  const { status, data } = await minta(`${sesi.url}/api/${jalur}`, isi ? 'POST' : 'GET', { token: sesi.token, data: isi });
  if (sesiBerakhir(status, data, sesi.serverId)) throw new SesiBerakhir();
  if (status === 200 && data && typeof data === 'object') return data as T;
  if (data?.pesan) throw new Ditolak(data.pesan, status);
  throw new TidakTerjangkau(status);
}
