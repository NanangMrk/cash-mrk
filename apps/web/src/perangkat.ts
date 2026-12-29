/** "SM-S948B · Aplikasi" dari user agent yang disimpan server. */
export function namaPerangkat(ua: string) {
  const android = ua.match(/Android [\d.]+(?:; ([^;)]+?))?(?: Build\/[^;)]*)?[;)]/);
  const model = android?.[1] && android[1] !== 'K' ? android[1] : 'HP Android';
  if (android) return `${model} · ${/; wv\)/.test(ua) ? 'Aplikasi' : 'Browser'}`;
  const jenis = [['iPhone', /iPhone/], ['iPad', /iPad/], ['Mac', /Macintosh/], ['Windows', /Windows/], ['Linux', /Linux/]] as const;
  return `${jenis.find(([, pola]) => pola.test(ua))?.[0] ?? 'Perangkat lain'} · Browser`;
}

export function terakhirAktif(iso: string, kini = new Date()) {
  const t = new Date(iso);
  if (kini.getTime() - t.getTime() < 5 * 60 * 1000) return 'Aktif baru saja';
  const jam = t.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
  if (t.toDateString() === kini.toDateString()) return `Aktif hari ini, ${jam}`;
  const tanggal = t.toLocaleDateString('id-ID', {
    weekday: 'short', day: 'numeric', month: 'short',
    ...(t.getFullYear() !== kini.getFullYear() && { year: 'numeric' }),
  });
  return `Aktif ${tanggal}, ${jam}`;
}
