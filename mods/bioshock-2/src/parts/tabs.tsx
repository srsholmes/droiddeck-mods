import { useArt } from "./art.tsx";

export const TABS = [
  { key: "map", label: "Map" },
  { key: "weapons", label: "Weapons" },
  { key: "genes", label: "Genes" },
  { key: "setup", label: "Setup" },
] as const;
export type Tab = (typeof TABS)[number]["key"];

/** The game's own menu plates along the top, the open one lit. */
export function PlateTabs({ open, onTap }: { open: Tab; onTap: (tab: Tab) => void }) {
  const [plate, lit] = [useArt("tab"), useArt("tabOpen")];
  return (
    <nav className="relative z-10 flex h-[50px] shrink-0 gap-1 px-1.5 pt-1">
      {TABS.map(({ key, label }) => (
        <button
          key={key}
          type="button"
          aria-current={key === open ? "page" : undefined}
          onClick={() => onTap(key)}
          style={key === open ? lit : plate}
          className={`min-w-touch flex-1 font-display text-[19px] portrait:text-[15px] ${key === open ? "plate-lit" : "plate"}`}
        >
          {label}
        </button>
      ))}
    </nav>
  );
}
