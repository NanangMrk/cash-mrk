import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';

/** ID pengingat mulai dari sini, supaya tidak bertabrakan dengan peringatan anggaran. */
const PENGINGAT = 1_000_000_000;

/** Notifikasi HP, hanya di APK. Izinnya diminta saat pertama kali ada yang perlu diberitahukan; kalau ditolak, peringatan di aplikasi tetap muncul. */
export async function kirimNotifikasi(isi: { judul: string; isi: string }[], rute: string) {
  if (!Capacitor.isNativePlatform() || !isi.length) return;
  if ((await LocalNotifications.requestPermissions()).display !== 'granted') return;
  const id = Math.floor(Date.now() / 1000) % PENGINGAT;
  await LocalNotifications.schedule({ notifications: isi.map((n, i) => ({ id: id + i, title: n.judul, body: n.isi, isExactNotification: false, extra: { rute } })) });
}

let terpasang = '';
let giliran: Promise<unknown> = Promise.resolve();
/** Menjadwalkan pengingat jam 08.00 waktu HP, jadi tetap muncul saat offline atau aplikasi tertutup. Daftar baru menggantikan yang lama; daftar kosong membatalkan semua. */
export function aturPengingat(isi: { tanggal: string; judul: string; isi: string }[]) {
  if (!Capacitor.isNativePlatform()) return;
  const tanda = JSON.stringify(isi);
  if (tanda === terpasang) return;
  terpasang = tanda;
  giliran = giliran.then(async () => {
    const lama = (await LocalNotifications.getPending()).notifications.filter((n) => n.id >= PENGINGAT).map(({ id }) => ({ id }));
    if (lama.length) await LocalNotifications.cancel({ notifications: lama });
    const nanti = isi.map((x) => ({ ...x, at: new Date(`${x.tanggal}T08:00:00`) })).filter((x) => x.at.getTime() > Date.now());
    if (!nanti.length || (await LocalNotifications.requestPermissions()).display !== 'granted') return;
    // Tepat jam 08.00 hanya kalau HP sudah mengizinkan. Tanpa ini pustakanya membuka layar Pengaturan setiap menjadwalkan.
    const isExactNotification = (await LocalNotifications.checkExactNotificationSetting()).exact_alarm === 'granted';
    // ID per hari, supaya pengingat hari lain tidak menimpa yang masih tampil di layar HP.
    const id = (x: { tanggal: string }, i: number) => PENGINGAT + (Date.parse(x.tanggal) / 86400_000) * 50 + i;
    await LocalNotifications.schedule({
      notifications: nanti.map((x, i) => ({ id: id(x, i), isExactNotification, title: x.judul, body: x.isi, schedule: { at: x.at, allowWhileIdle: true }, extra: { rute: 'berulang' } })),
    });
  }).catch(() => { terpasang = ''; }); // dicoba lagi saat datanya diperbarui
}

/** Mengetuk notifikasi membuka layarnya. */
export function dengarNotifikasi(buka: (rute: string) => void) {
  if (!Capacitor.isNativePlatform()) return () => {};
  const p = LocalNotifications.addListener('localNotificationActionPerformed', ({ notification }) => {
    if (typeof notification.extra?.rute === 'string') buka(notification.extra.rute);
  });
  return () => { void p.then((x) => x.remove()); };
}
