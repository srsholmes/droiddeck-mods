import type { Tab } from "../logic/follow.ts";

const TABS: readonly [Tab, string][] = [
  ["shop", "Shop"],
  ["stats", "Stats"],
  ["build", "Build"],
  ["setup", "Setup"],
];

export function Tabs({ active, onPick }: { active: Tab; onPick: (tab: Tab) => void }) {
  return (
    <nav className="flex shrink-0 gap-1.5 px-2.5 pb-2 pt-1">
      {TABS.map(([tab, label]) => (
        <button
          key={tab}
          type="button"
          aria-current={tab === active ? "page" : undefined}
          onClick={() => onPick(tab)}
          className={`min-h-[46px] flex-1 text-[18px] font-extrabold ${tab === active ? "bone" : "key"}`}
        >
          {label}
        </button>
      ))}
    </nav>
  );
}
