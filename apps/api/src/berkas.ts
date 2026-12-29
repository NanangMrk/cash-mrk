import { resolve } from 'node:path';

export const FOLDER_DATA = resolve(process.env.DATA_DIR ?? 'data');
export const BERKAS_DB = resolve(FOLDER_DATA, 'cashflow.db');
