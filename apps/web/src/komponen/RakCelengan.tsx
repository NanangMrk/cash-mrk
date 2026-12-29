import { Celengan, type Hewan } from './Celengan.tsx';

export function RakCelengan({ hewan, ukuran, tumpang }: { hewan: Hewan[]; ukuran: number; tumpang: number }) {
  return (
    <>
      <div className="relative z-1 grid" style={{ marginBottom: -tumpang, gridTemplateColumns: `repeat(${hewan.length}, minmax(0, 1fr))` }}>
        {hewan.map((h, i) => (
          <div key={h} className="flex justify-center">
            <Celengan hewan={h} ukuran={ukuran} jeda={i * 0.8} />
          </div>
        ))}
      </div>
      <div aria-hidden className="h-[14px] rounded-[7px] bg-wood shadow-[inset_0_-5px_0_var(--wood-dark)]" />
    </>
  );
}
