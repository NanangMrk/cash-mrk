import { defineConfig } from 'prisma/config';
import { BERKAS_DB } from './src/berkas.ts';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  datasource: { url: `file:${BERKAS_DB}` },
});
