export const adalahLocalhost = (teks: string) =>
  /^\s*(https?:\/\/)?(localhost|127(\.\d+){3}|\[::1\])(:|\/|\s*$)/i.test(teks);

/** IP rumah, 100.64/10 (Tailscale), .local, .lan, atau nama komputer tanpa titik. */
function alamatLokal(host: string) {
  const ip = host.match(/^(\d+)\.(\d+)\.\d+\.\d+$/);
  if (!ip) return !host.includes('.') || /\.(local|lan)$/.test(host);
  const [a, b] = [Number(ip[1]), Number(ip[2])];
  return a === 10 || (a === 192 && b === 168) || (a === 172 && b >= 16 && b <= 31)
    || (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254);
}

/** Merapikan link yang diketik. `http` hanya untuk jaringan rumah, karena isinya tidak terenkripsi. */
export function rapikanLink(teks: string): { url: string } | { salah: string } {
  const isi = teks.trim();
  const berskema = /^[a-z][a-z0-9+.-]*:\/\//i.test(isi);
  let u: URL;
  try {
    u = new URL(berskema ? isi : `http://${isi}`);
  } catch {
    return { salah: 'Alamatnya belum lengkap. Contoh: http://192.168.1.10:8080' };
  }
  if (!/^https?:$/.test(u.protocol)) return { salah: 'Alamat harus diawali http:// atau https://' };
  const lokal = alamatLokal(u.hostname);
  if (!berskema && !lokal) return { url: new URL(`https://${isi}`).origin };
  if (u.protocol === 'http:' && !lokal) return { salah: 'Dari luar rumah harus pakai https:// supaya password aman.' };
  return { url: u.origin };
}
