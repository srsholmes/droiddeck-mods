import type { Tab } from "../logic/view.ts";

const TABS: { key: Tab; label: string }[] = [
  { key: "now", label: "Now" },
  { key: "build", label: "Build" },
  { key: "boss", label: "Boss" },
];

/** Three thumb-sized tabs down the right side. Now follows the game by itself. */
export function Rail({ active, held, onTap }: { active: Tab; held: boolean; onTap: (tab: Tab) => void }) {
  return (
    <nav className="absolute inset-y-0 right-0 z-20 flex w-16 flex-col" style={{ background: "linear-gradient(90deg, transparent, #000c 40%)" }}>
      {TABS.map(({ key, label }) => (
        <button
          key={key}
          type="button"
          aria-current={key === active ? "page" : undefined}
          onClick={() => onTap(key)}
          className={`relative isolate flex flex-1 flex-col items-center justify-center text-[19px] font-bold leading-5 ${key === active ? "tab-lit text-tab" : "text-muted"}`}
        >
          {label}
          {held && key === active && <span className="absolute bottom-[calc(50%-46px)] text-base leading-4 text-muted">Held</span>}
        </button>
      ))}
    </nav>
  );
}
