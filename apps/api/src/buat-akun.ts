// Pakai: node src/buat-akun.ts <username> <nama> [admin|anggota]
// Password ditanyakan, tidak lewat argumen, supaya tidak tertinggal di riwayat terminal.
import { createInterface } from 'node:readline/promises';
import { Writable } from 'node:stream';
import { buatAkun, IsianSalah } from './akun.ts';
import { db } from './db.ts';


const [username = '', name = '', role = 'admin'] = process.argv.slice(2);
if (!username || !name) {
  console.error('Pakai: buat-akun <username> <nama> [admin|anggota]');
  process.exit(2);
}
process.stdout.write('Password baru (minimal 8 huruf, tidak ditampilkan): ');
const bisu = new Writable({ write: (_b, _e, selesai) => selesai() });
const rl = createInterface({ input: process.stdin, output: bisu, terminal: process.stdin.isTTY });
const password = await rl.question('');
rl.close();
console.log();
try {
  const user = await buatAkun({ username, name, role, password });
  console.log(`Akun "${user.username}" (${user.role}) dibuat.`);
} catch (e) {
  if (!(e instanceof IsianSalah)) throw e;
  console.error(e.message);
  process.exitCode = 1;
}
await db.$disconnect();
