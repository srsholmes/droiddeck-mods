/** What src/pictures/make.py puts next to each other. */
const SHEETS = {
  rail: ["map", "party", "gambits", "licences", "hunts", "setup"],
  kinds: ["weapon", "armor", "accessory", "magick", "technick", "boost", "quickening", "esper", "other"],
  tiles: ["owned", "buy", "dear", "barred", "closed"],
} as const;
type Sheets = typeof SHEETS;

/** One picture of a row of square ones. */
export function Sign<K extends keyof Sheets>({ of, name, size, className = "" }: { of: K; name: Sheets[K][number]; size: number; className?: string }) {
  const names: readonly string[] = SHEETS[of];
  const i = names.indexOf(name);
  return (
    <i
      className={`sheet sheet-${of} shrink-0 ${className}`}
      style={{
        width: size,
        height: size,
        backgroundSize: `${names.length * size}px ${size}px`,
        backgroundPosition: `${-i * size}px 0`,
      }}
    />
  );
}
