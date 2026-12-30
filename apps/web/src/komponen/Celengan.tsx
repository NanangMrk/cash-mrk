import ayam from '../../../../design/celengan/ayam.svg?raw';
import gajah from '../../../../design/celengan/gajah.svg?raw';
import ikan from '../../../../design/celengan/ikan.svg?raw';
import ayamSenang from '../../../../design/celengan/ayam-senang.svg?raw';
import gajahSenang from '../../../../design/celengan/gajah-senang.svg?raw';
import ikanSenang from '../../../../design/celengan/ikan-senang.svg?raw';
import { gambarMerek, MEREK, type IkonMerek } from './ikonDompet.ts';

const GAMBAR = { ayam, gajah, ikan };
const SENANG = { ayam: ayamSenang, gajah: gajahSenang, ikan: ikanSenang };
type Binatang = keyof typeof GAMBAR;
/** Celengan bawaan, atau gambar pilihan pengguna sebagai data URL. */
export type Hewan = Binatang | IkonMerek | `data:image/jpeg;base64,${string}`;
export const HEWAN = Object.keys(GAMBAR) as Binatang[];
export const gambarSendiri = (h: Hewan) => h.startsWith('data:');

/** SVG disisipkan (bukan <img>) supaya matanya bisa berkedip. Isinya berkas tetap dari design/. */
export function Celengan({ hewan, ukuran, jeda = 0, senang }: { hewan: Hewan; ukuran: number; jeda?: number; senang?: boolean }) {
  if (gambarSendiri(hewan)) return (
    <div className="flex flex-none items-end justify-center" style={{ width: ukuran, height: ukuran, paddingBottom: ukuran * 0.05 }}>
      <img src={hewan} alt="" className="gerak-napas size-[86%] border-line bg-white object-cover" style={{ borderRadius: ukuran * 0.22, borderWidth: Math.max(1, ukuran / 40) }} />
    </div>
  );
  return (
    <div
      className="celengan flex-none"
      style={{ width: ukuran, height: ukuran, '--jeda': `${jeda}s` } as React.CSSProperties}
      dangerouslySetInnerHTML={{ __html: hewan in MEREK ? gambarMerek(hewan as IkonMerek, senang) : (senang ? SENANG : GAMBAR)[hewan as Binatang] }}
    />
  );
}
