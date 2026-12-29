export type TabKey = "map" | "fight" | "boost" | "about";
const TABS: { key: TabKey; label: string }[] = [
  { key: "map", label: "Map" },
  { key: "fight", label: "Fight" },
  { key: "boost", label: "Boost" },
  { key: "about", label: "Setup" },
];

export const RAIL_WIDTH = 104;
/** What the longest name takes with the hand before it: more than the rail. */
export const HAND_WIDTH = 128;

/** @param boosted A booster is on: its tab says so, whichever screen is open. FF7's menu on the right. The hand says "here", and nothing else on the page uses it. */
export function Rail({ active, boosted, onChange }: { active: TabKey; boosted: boolean; onChange: (key: TabKey) => void }) {
  return (
    <nav
      className="absolute inset-y-0 right-0 z-10 flex flex-col justify-around bg-gradient-to-r from-transparent via-black/60 to-black/80"
      style={{ width: RAIL_WIDTH }}
    >
      {TABS.map((tab) => {
        const on = tab.key === active;
        const lit = tab.key === "boost" && boosted;
        return (
          <button
            key={tab.key}
            type="button"
            aria-current={on ? "page" : undefined}
            onClick={() => onChange(tab.key)}
            className={`flex min-h-[72px] items-center justify-end gap-1 pr-3 ${on ? "text-2xl font-bold" : "text-lg"} ${lit ? "text-accent" : on ? "" : "text-muted"}`}
          >
            {on && <Hand />}
            {lit && !on ? "Boost on" : tab.label}
          </button>
        );
      })}
    </nav>
  );
}

/** A white glove pointing right, drawn for this page. */
function Hand() {
  return (
    <svg viewBox="0 0 48 30" className="h-[22px] w-9 shrink-0 drop-shadow-[0_2px_3px_#000c]" aria-hidden>
      <g stroke="#3b4152" strokeWidth="1.6" strokeLinejoin="round">
        <path d="M2 9 L12 5 L14 25 L3 26 Z" fill="#c9cfdd" />
        <path d="M11 6 C17 2 24 2 27 5 L44 7 C48 8 48 13 44 13 L30 14 C32 17 31 20 28 20 C29 23 26 26 23 25 C20 28 14 27 12 25 Z" fill="#fff" />
        <path d="M22 14 L30 14 M21 20 L28 20 M20 9 C22 11 24 12 27 12" fill="none" />
      </g>
    </svg>
  );
}
