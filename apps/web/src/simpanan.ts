import { SecureStorage } from '@aparajita/capacitor-secure-storage';

export type User = { name: string; username: string; role: string };
export type Server = { url: string; serverId: string };
export type Sesi = Server & { token: string; user: User };

// Di Android terenkripsi dengan kunci dari Keystore. Di web plugin ini memakai localStorage biasa.
const baca = (k: string) => SecureStorage.get(k) as Promise<unknown>;

export const bacaSesi = () => baca('sesi') as Promise<Sesi | null>;
export const simpanSesi = (s: Sesi) => SecureStorage.set('sesi', s);
export const hapusSesi = () => SecureStorage.remove('sesi');
export const bacaServer = () => baca('server') as Promise<Server | null>;
export const simpanServer = (s: Server) => SecureStorage.set('server', s);
