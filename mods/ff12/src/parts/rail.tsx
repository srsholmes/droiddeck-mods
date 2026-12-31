import { Sign } from "./sign.tsx";

export const TABS = ["map", "party", "gambits", "licences", "hunts", "setup"] as const;
export type Tab = (typeof TABS)[number];
const LABELS: Record<Tab, string> = {
  map: "Map",
  party: "Party",
  gambits: "Gambits",
  licences: "Licences",
  hunts: "Hunts",
  setup: "Setup",
};

/** Down the left side; along the bottom when the screen is upright. */
export function Rail({ open, onOpen }: { open: Tab; onOpen: (tab: Tab) => void }) {
  return (
    <nav className="rail relative z-10 flex shrink-0 landscape:w-[64px] landscape:flex-col portrait:order-last portrait:h-[64px]">
      {TABS.map((tab) => (
        <button
          key={tab}
          type="button"
          aria-current={tab === open ? "page" : undefined}
          onClick={() => onOpen(tab)}
          className={`rail-tab press ${tab === open ? "rail-open" : ""}`}
        >
          <Sign of="rail" name={tab} size={40} className="relative" />
          <span className="relative">{LABELS[tab]}</span>
        </button>
      ))}
    </nav>
  );
}
