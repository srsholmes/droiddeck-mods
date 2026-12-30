import type { Tab } from "../logic/view.ts";
import { Pic } from "./art.tsx";

const TABS: { key: Tab; label: string; icon: number }[] = [
  { key: "battle", label: "Battle", icon: 29 },
  { key: "map", label: "Map", icon: 44 },
  { key: "boost", label: "Boost", icon: 26 },
  { key: "setup", label: "Setup", icon: 31 },
  { key: "settings", label: "Settings", icon: 14 },
];

/** boosted: something on the Boost page is on. Down the right side; along the bottom when the screen is upright. The open tab is a pale pointed one. */
export function Rail({ open, held, boosted, onTap }: { open: Tab; held: boolean; boosted: boolean; onTap: (tab: Tab) => void }) {
  return (
    <nav className="rail relative z-10 flex shrink-0 portrait:h-[70px] landscape:w-[70px] landscape:flex-col">
      {TABS.map(({ key, label, icon }) => (
        <button
          key={key}
          type="button"
          aria-current={key === open ? "page" : undefined}
          onClick={() => onTap(key)}
          className={`rail-tab ${key === open ? "rail-open" : ""}`}
        >
          <Pic name={`icon:${icon}`} className="h-9 drop-shadow-[0_2px_3px_#000a]" />
          <span className={key === "boost" && boosted && key !== open ? "text-accent" : ""}>{key === "boost" && boosted ? "Boost on" : label}</span>
          {key === open && held && <span className="rounded-sm bg-[#1b2763] px-1.5 text-white">Held</span>}
        </button>
      ))}
    </nav>
  );
}
