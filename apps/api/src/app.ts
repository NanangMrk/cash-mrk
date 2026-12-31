import express, { type NextFunction, type Request, type Response } from 'express';
import { rateLimit, ipKeyGenerator } from 'express-rate-limit';
import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import { buatAdminPertama, buatAkun, hashPasswordBaru, IsianSalah } from './akun.ts';
import { pasangCatatan } from './catatan.ts';
import { pasangNota } from './nota.ts';
import { pasangPembaca } from './pembaca.ts';
import { sedangMemulihkan } from './pulih.ts';
import { pasangRilis } from './rilis.ts';
import { db } from './db.ts';
import type { User } from './generated/client.ts';
import { cocokPassword, hashPassword, hashToken, tokenBaru } from './rahasia.ts';
import paket from '../package.json' with { type: 'json' };

/** Hasil `npm run build -w apps/web`. */
const WEB = join(import.meta.dirname, '../../web/dist');

/** Hash pembanding supaya username yang tidak ada tetap dijawab selama yang ada. */
const HASH_KOSONG = await hashPassword(tokenBaru());

const ringkas = (u: User) => ({ name: u.name, username: u.username, role: u.role });

const BATAS = {
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'terlalu_sering', pesan: 'Terlalu banyak percobaan. Coba lagi 15 menit lagi.' },
} as const;

export async function buatApp() {
  await db.setting.upsert({ where: { key: 'server_id' }, update: {}, create: { key: 'server_id', value: randomUUID() } });
  // Dibaca setiap kali, karena memulihkan backup dari server lain ikut membawa ID-nya.
  const bacaServerId = async () => (await db.setting.findUniqueOrThrow({ where: { key: 'server_id' } })).value;

  const app = express();
  app.set('trust proxy', 'loopback'); // hanya proxy di komputer yang sama; selain itu IP-nya bisa dipalsukan
  app.disable('x-powered-by');
  app.use('/api', (_req, res, lanjut) => {
    if (sedangMemulihkan()) res.status(503).json({ error: 'sedang_memulihkan' });
    else lanjut();
  });
  app.use(['/api/nota', '/api/backup'], express.json({ limit: '5mb' })); // foto dan potongan backup
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/health', async (_req, res) => {
    res.json({ app: 'cashflow', serverId: await bacaServerId(), versi: paket.version, perluSetup: !(await db.user.count()) });
  });

  async function masukkan(user: User, perangkat: unknown) {
    const token = tokenBaru();
    await db.device.create({
      data: {
        userId: user.id,
        tokenHash: hashToken(token),
        name: typeof perangkat === 'string' && perangkat ? perangkat.slice(0, 200) : 'Tidak dikenal',
      },
    });
    return { token, user: ringkas(user) };
  }

  app.post('/api/setup', async (req, res) => {
    const user = await buatAdminPertama(req.body ?? {});
    if (user) res.json(await masukkan(user, req.body.perangkat));
    else res.status(403).json({ error: 'sudah_setup', pesan: 'Server ini sudah punya akun. Masuk seperti biasa.' });
  });

  const batasLogin = rateLimit({
    ...BATAS,
    // Per username juga, karena di balik Docker/Tunnel semua orang bisa tampak dari satu IP.
    keyGenerator: (req) => `${ipKeyGenerator(req.ip ?? '')}|${String(req.body?.username).trim().toLowerCase()}`,
  });

  app.post('/api/login', batasLogin, async (req, res) => {
    const { username, password, perangkat } = req.body ?? {};
    if (typeof username !== 'string' || typeof password !== 'string' || password.length > 200) {
      res.status(400).json({ error: 'isian_salah' });
      return;
    }
    const user = await db.user.findUnique({ where: { username: username.trim().toLowerCase() } });
    const cocok = await cocokPassword(password, user?.passwordHash ?? HASH_KOSONG);
    if (!user || !cocok || !user.active) {
      res.status(401).json({ error: 'login_salah' });
      return;
    }
    res.json(await masukkan(user, perangkat));
  });

  /** Mengembalikan perangkat yang sah, atau menjawab 401 dan mengembalikan null. */
  async function perangkatSah(req: Request, res: Response) {
    const token = req.headers.authorization?.match(/^Bearer (.+)$/)?.[1];
    const d = token && await db.device.findUnique({ where: { tokenHash: hashToken(token) }, include: { user: true } });
    if (d && !d.revokedAt && d.user.active) {
      await db.device.update({ where: { id: d.id }, data: { lastActiveAt: new Date() } });
      return d;
    }
    // serverId membuktikan 401 ini dari server kita, bukan dari proxy atau halaman WiFi.
    res.status(401).json({ error: 'sesi_berakhir', serverId: await bacaServerId() });
    return null;
  }

  type Perangkat = NonNullable<Awaited<ReturnType<typeof perangkatSah>>>;
  type Kerja = (req: Request<{ id: string }>, res: Response, d: Perangkat) => Promise<unknown>;

  /** Handler untuk yang sudah masuk. Nilai kembaliannya menjadi jawaban JSON. */
  const bagi = (peran: 'semua' | 'admin', kerja: Kerja) => async (req: Request<{ id: string }>, res: Response) => {
    const d = await perangkatSah(req, res);
    if (!d) return;
    if (peran === 'admin' && d.user.role !== 'admin') {
      res.status(403).json({ error: 'khusus_admin', pesan: 'Hanya admin yang bisa melakukan ini.' });
      return;
    }
    res.json(await kerja(req, res, d) ?? {});
  };

  const cabutSemua = (userId: string, kecuali?: string) =>
    db.device.updateMany({ where: { userId, revokedAt: null, id: { not: kecuali } }, data: { revokedAt: new Date() } });

  app.get('/api/me', bagi('semua', async (_req, _res, d) => ({ user: ringkas(d.user) })));

  app.post('/api/logout', bagi('semua', async (_req, _res, d) => {
    await db.device.update({ where: { id: d.id }, data: { revokedAt: new Date() } });
  }));

  const batasSandi = rateLimit({
    ...BATAS,
    keyGenerator: (req) => hashToken(req.headers.authorization ?? ''),
  });

  app.post('/api/me/password', batasSandi, bagi('semua', async (req, _res, d) => {
    const { lama, baru } = req.body ?? {};
    if (typeof lama !== 'string' || lama.length > 200 || !(await cocokPassword(lama, d.user.passwordHash)))
      throw new IsianSalah('Password sekarang salah.');
    const passwordHash = await hashPasswordBaru(baru);
    await db.$transaction([
      db.user.update({ where: { id: d.userId }, data: { passwordHash } }),
      cabutSemua(d.userId, d.id),
    ]);
  }));

  app.get('/api/anggota', bagi('admin', async (_req, _res, d) => {
    const semua = await db.user.findMany({
      orderBy: [{ active: 'desc' }, { name: 'asc' }],
      include: { devices: { where: { revokedAt: null }, orderBy: { lastActiveAt: 'desc' } } },
    });
    return {
      anggota: semua.map((u) => ({
        ...ringkas(u),
        id: u.id,
        active: u.active,
        saya: u.id === d.userId,
        perangkat: u.devices.map((p) => ({ id: p.id, name: p.name, lastActiveAt: p.lastActiveAt, ini: p.id === d.id })),
      })),
    };
  }));

  app.post('/api/anggota', bagi('admin', async (req) => {
    await buatAkun(req.body ?? {});
  }));

  /** Admin tidak mengubah dirinya di sini, jadi selalu tersisa satu admin aktif. */
  async function orangLain(id: string, d: Perangkat) {
    if (id === d.userId) throw new IsianSalah('Ini akunmu sendiri. Ganti password lewat layar Akun.');
    if (!(await db.user.findUnique({ where: { id } }))) throw new IsianSalah('Akun itu tidak ditemukan.');
    return id;
  }

  app.post('/api/anggota/:id/password', bagi('admin', async (req, _res, d) => {
    const id = await orangLain(req.params.id, d);
    const passwordHash = await hashPasswordBaru(req.body?.password);
    await db.$transaction([db.user.update({ where: { id }, data: { passwordHash } }), cabutSemua(id)]);
  }));

  app.post('/api/anggota/:id/aktif', bagi('admin', async (req, _res, d) => {
    const id = await orangLain(req.params.id, d);
    const active = req.body?.active;
    if (typeof active !== 'boolean') throw new IsianSalah('Pilihan aktif tidak dikenali.');
    // Perangkat dicabut juga, supaya sesi lama tidak hidup lagi saat akun diaktifkan kembali.
    await db.$transaction([db.user.update({ where: { id }, data: { active } }), cabutSemua(id)]);
  }));

  app.post('/api/perangkat/:id/cabut', bagi('admin', async (req) => {
    await db.device.updateMany({ where: { id: req.params.id, revokedAt: null }, data: { revokedAt: new Date() } });
  }));

  pasangCatatan(app, bagi, ringkas);
  pasangPembaca(app, bagi);
  pasangNota(app, bagi);
  pasangRilis(app, bagi);

  app.use('/api', (_req, res) => { res.status(404).json({ error: 'tidak_ada' }); });

  app.use('/assets', express.static(join(WEB, 'assets'), { immutable: true, maxAge: '1y', fallthrough: false }));
  app.use(express.static(WEB, { cacheControl: false, setHeaders: (res) => { res.setHeader('Cache-Control', 'no-cache'); } }));
  app.get('/{*jalur}', (_req, res) => { res.sendFile('index.html', { root: WEB, cacheControl: false, headers: { 'Cache-Control': 'no-cache' } }); });
  app.use((e: Error & { status?: number }, _req: Request, res: Response, _next: NextFunction) => {
    if (e instanceof IsianSalah) res.status(400).json({ error: 'isian_salah', pesan: e.message });
    else {
      const status = e.status ?? 500;
      if (status >= 500) console.error(e);
      res.status(status).json({ error: status >= 500 ? 'server' : 'permintaan_salah' });
    }
  });
  return app;
}
