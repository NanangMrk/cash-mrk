import { db } from './db.ts';
import { hashPassword } from './rahasia.ts';

/** Kesalahan isian. `message` aman ditampilkan ke pengguna. */
export class IsianSalah extends Error {}

const teks = (x: unknown) => (typeof x === 'string' ? x.trim() : '');

export function hashPasswordBaru(password: unknown) {
  if (typeof password !== 'string' || password.length < 8 || password.length > 200)
    throw new IsianSalah('Password harus 8 sampai 200 huruf.');
  return hashPassword(password);
}

export async function dataAkun(isi: { name?: unknown; username?: unknown; password?: unknown; role?: unknown }) {
  const name = teks(isi.name);
  const username = teks(isi.username).toLowerCase();
  if (!name || name.length > 40) throw new IsianSalah('Isi nama, paling panjang 40 huruf.');
  if (!/^[a-z0-9._-]{2,30}$/.test(username))
    throw new IsianSalah('Username 2 sampai 30 huruf, hanya huruf, angka, titik, strip, atau garis bawah.');
  if (isi.role !== 'admin' && isi.role !== 'anggota') throw new IsianSalah('Pilih perannya dulu.');
  return { name, username, role: isi.role, passwordHash: await hashPasswordBaru(isi.password) };
}

export async function buatAkun(isi: Parameters<typeof dataAkun>[0]) {
  const data = await dataAkun(isi);
  if (await db.user.findUnique({ where: { username: data.username } }))
    throw new IsianSalah(`Username "${data.username}" sudah dipakai.`);
  return db.user.create({ data });
}

/** Admin pertama. Mengembalikan null bila sudah ada akun. */
export async function buatAdminPertama(isi: Parameters<typeof dataAkun>[0]) {
  if (await db.user.count()) return null;
  const data = await dataAkun({ ...isi, role: 'admin' });
  return db.$transaction(async (t) => ((await t.user.count()) ? null : t.user.create({ data })));
}
