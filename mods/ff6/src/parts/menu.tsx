import type { Tab } from "../logic/screen.ts";
import { Hand } from "./sprite.tsx";

const LABEL: Record<Tab, string> = { map: "Map", magic: "Magic", battle: "Fight", setup: "Setup" };

/** In the corner of the map and of a fight. */
export function SetupButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" className="window min-h-touch shrink-0 px-3 text-[17px] text-muted" onClick={onClick}>
      Setup
    </button>
  );
}

/** The tabs, drawn as the game's own little command menu. */
export function Menu({ tabs, active, onPick }: { tabs: Tab[]; active: Tab; onPick: (tab: Tab) => void }) {
  return (
    <nav className="window flex w-32 shrink-0 flex-col justify-center">
      {tabs.map((tab) => (
        <button
          key={tab}
          type="button"
          aria-current={tab === active ? "page" : undefined}
          onClick={() => onPick(tab)}
          className={`flex min-h-touch items-center gap-1 pl-1 text-left text-xl ${tab === active ? "text-ink" : "text-muted"}`}
        >
          <span className="h-9 w-9">{tab === active && <Hand className="h-9 w-9" />}</span>
          {LABEL[tab]}
        </button>
      ))}
    </nav>
  );
}
