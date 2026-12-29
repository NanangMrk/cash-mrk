import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3';
import { BERKAS_DB } from './berkas.ts';
import { PrismaClient } from './generated/client.ts';

export const db = new PrismaClient({ adapter: new PrismaBetterSqlite3({ url: `file:${BERKAS_DB}` }) });
