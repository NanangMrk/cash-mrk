import ayam from '../../../../design/celengan/ayam.svg?raw';
import gajah from '../../../../design/celengan/gajah.svg?raw';
import ikan from '../../../../design/celengan/ikan.svg?raw';
import ayamSenang from '../../../../design/celengan/ayam-senang.svg?raw';
import gajahSenang from '../../../../design/celengan/gajah-senang.svg?raw';
import ikanSenang from '../../../../design/celengan/ikan-senang.svg?raw';

const GAMBAR = { ayam, gajah, ikan };
const SENANG = { ayam: ayamSenang, gajah: gajahSenang, ikan: ikanSenang };
export type Hewan = keyof typeof GAMBAR;
export const HEWAN = Object.keys(GAMBAR) as Hewan[];

/** SVG disisipkan (bukan <img>) supaya matanya bisa berkedip. Isinya berkas tetap dari design/. */
export function Celengan({ hewan, ukuran, jeda = 0, senang }: { hewan: Hewan; ukuran: number; jeda?: number; senang?: boolean }) {
  return (
    <div
      className="celengan flex-none"
      style={{ width: ukuran, height: ukuran, '--jeda': `${jeda}s` } as React.CSSProperties}
      dangerouslySetInnerHTML={{ __html: (senang ? SENANG : GAMBAR)[hewan] }}
    />
  );
}
