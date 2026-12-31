export const TABS = [
  { key: "map", label: "Map" },
  { key: "weapons", label: "Weapons" },
  { key: "genes", label: "Genes" },
  { key: "diaries", label: "Diaries" },
] as const;
export type Tab = (typeof TABS)[number]["key"] | "setup";

/** The game's own buttons along the top; the open one is lit. */
export function Rail({ open, onTap }: { open: Tab; onTap: (tab: Tab) => void }) {
  return (
    <nav className="relative z-10 flex h-[50px] shrink-0 items-stretch gap-0.5 px-1 pt-0.5">
      {TABS.map(({ key, label }) => (
        <button
          key={key}
          type="button"
          aria-current={key === open ? "page" : undefined}
          onClick={() => onTap(key)}
          className={`min-w-0 flex-1 tab-text font-display leading-none ${key === open ? "pill-lit" : "pill text-muted"}`}
        >
          {label}
        </button>
      ))}
      <button
        type="button"
        aria-label="Setup"
        aria-current={open === "setup" ? "page" : undefined}
        onClick={() => onTap("setup")}
        className={`flex w-[48px] shrink-0 items-center justify-center ${open === "setup" ? "knob-lit" : "knob text-muted"}`}
      >
        <svg viewBox="-12 -12 24 24" className="h-[24px] w-[24px]" aria-hidden>
          <g fill="currentColor">
            {[0, 45, 90, 135].map((a) => (
              <rect key={a} x="-2" y="-10.5" width="4" height="21" transform={`rotate(${a})`} />
            ))}
            <circle r="7.5" />
          </g>
          <circle r="3.2" fill="#1b0f08" />
        </svg>
      </button>
    </nav>
  );
}
