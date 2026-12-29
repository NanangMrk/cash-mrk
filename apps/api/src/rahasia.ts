import { createHash, randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from 'node:crypto';

const OPSI: ScryptOptions = { N: 2 ** 17, r: 8, p: 1, maxmem: 256 * 1024 * 1024 };

const turunkan = (password: string, garam: Buffer) =>
  new Promise<Buffer>((ok, gagal) =>
    scrypt(password.normalize(), garam, 32, OPSI, (e, k) => (e ? gagal(e) : ok(k))));

export async function hashPassword(password: string) {
  const garam = randomBytes(16);
  return `${garam.toString('base64')}:${(await turunkan(password, garam)).toString('base64')}`;
}

export async function cocokPassword(password: string, hash: string) {
  const [garam, kunci] = hash.split(':').map((b) => Buffer.from(b, 'base64'));
  return timingSafeEqual(await turunkan(password, garam), kunci);
}

export const tokenBaru = () => randomBytes(32).toString('base64url');
export const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');
