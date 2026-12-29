import { resolve } from 'node:path';

export const FOLDER_DATA = resolve(process.env.DATA_DIR ?? 'data');
/** `8080`, atau `127.0.0.1:8080` supaya hanya bisa dibuka lewat proxy di komputer yang sama. */
export const [PORT, HOST] = (process.env.PORT || '3000').split(':').reverse();
export const BERKAS_DB = resolve(FOLDER_DATA, 'cashflow.db');
