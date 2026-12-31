export const TABS = [
  { key: "mission", label: "Mission" },
  { key: "powers", label: "Powers" },
  { key: "charms", label: "Charms" },
  { key: "gear", label: "Gear" },
  { key: "setup", label: "Setup" },
] as const;
export type Tab = (typeof TABS)[number]["key"];

/** Strips of ink along the bottom, the open one paper, as in the game's own menu. */
export function Rail({ open, onTap }: { open: Tab; onTap: (tab: Tab) => void }) {
  return (
    <nav className="relative z-10 flex h-[54px] shrink-0 items-stretch gap-1 px-2 pb-1">
      {TABS.map(({ key, label }) => (
        <button
          key={key}
          type="button"
          aria-label={label}
          aria-current={key === open ? "page" : undefined}
          onClick={() => onTap(key)}
          className={`min-w-touch flex-1 font-display text-[21px] uppercase ${key === open ? "paper" : "ink-strip text-muted"}`}
        >
          {label}
        </button>
      ))}
    </nav>
  );
}
