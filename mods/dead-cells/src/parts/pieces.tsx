import { useArt } from "../art.tsx";

/** A picture from the game at a whole-number-ish size, or nothing without art. */
export function Sprite({ name, width }: { name: string; width: number }) {
  const url = useArt().sprite(name);
  return url ? <img src={url} alt="" className="pixel flex-none" style={{ width }} /> : null;
}

export function Slot({ icon, name, size }: { icon?: readonly [number, number]; name?: string; size: number }) {
  const url = useArt().icon(icon);
  return (
    <span className="slot flex flex-none items-center justify-center text-muted" style={{ width: size, height: size }}>
      {url ? <img src={url} alt="" className="pixel" style={{ width: Math.round(size * 0.78) }} /> : <span className="text-2xl">{name ? name[0] : "+"}</span>}
    </span>
  );
}

/** Cells and gold. */
export function Purse({ cells, gold }: { cells: number; gold: number }) {
  return (
    <p className="outlined flex flex-none items-center gap-3 text-xl tabular-nums">
      <Amount sprite="iconCell" word="cells" width={22} value={cells} />
      <Amount sprite="iconCoin27" word="gold" width={22} value={gold} />
    </p>
  );
}

function Amount({ sprite, word, width, value }: { sprite: string; word: string; width: number; value: number }) {
  const painted = useArt().sprite(sprite) !== undefined;
  return (
    <span className="flex items-center gap-1.5">
      <Sprite name={sprite} width={width} />
      {value.toLocaleString("en")}
      {!painted && <span className="text-base text-muted">{word}</span>}
    </span>
  );
}
