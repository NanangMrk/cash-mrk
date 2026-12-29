import { Capacitor } from '@capacitor/core';
import { version } from '../package.json';

export const VERSI = version;
export const lebihBaru = (a: string, b: string) => a.localeCompare(b, undefined, { numeric: true }) > 0;
/** Versi APK di server yang lebih baru dari aplikasi ini. Di browser tidak perlu: halamannya selalu ikut server. */
export const versiBaru = (apk?: string | null) => (Capacitor.isNativePlatform() && apk && lebihBaru(apk, VERSI) ? apk : undefined);
/** Di APK, alamat di luar aplikasi dibuka browser HP, jadi layarnya tidak pindah. */
export const unduhApk = (url: string) => { location.href = `${url}/api/apk`; };
