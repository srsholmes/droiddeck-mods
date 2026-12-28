import type { Tab } from "../logic/view.ts";

const ICON: Record<Tab, string> = {
  battle: "M6 5L23 22M28 5L11 22M19 27L28 18M25 23L30 28M15 27L6 18M9 23L4 28",
  party:
    "M17 5C13 5 11 8 11 12C11 16 14 19 17 19C20 19 23 16 23 12C23 8 20 5 17 5ZM6 30C6 24 11 21 17 21C23 21 28 24 28 30ZM7 10C4 10 3 13 4 16C5 18 6 19 8 19M2 26C2 23 4 21 7 21M27 10C30 10 31 13 30 16C29 18 28 19 26 19M32 26C32 23 30 21 27 21",
  setup: "M6 9H20M26 9H29M6 17H9M15 17H29M6 25H17M23 25H29M23 6V12M12 14V20M20 22V28",
};
const TABS = [
  ["battle", "Battle", "tab-battle"],
  ["party", "Party", "tab-party"],
  ["setup", "Setup", "tab-setup"],
] as const;

export function Rail({ open, onTap }: { open: Tab; onTap: (tab: Tab) => void }) {
  return (
    <nav
      aria-label="Pages"
      className="relative z-10 flex w-16 shrink-0 flex-col justify-center gap-1 self-stretch py-2 portrait:h-16 portrait:w-full portrait:flex-row portrait:px-1 portrait:py-0"
    >
      {TABS.map(([tab, word, look]) => (
        <button key={tab} type="button" aria-current={tab === open ? "page" : undefined} onClick={() => onTap(tab)} className={`tab ${look} portrait:flex-row`}>
          <svg aria-hidden width="34" height="34" viewBox="0 0 34 34">
            <path d={ICON[tab]} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          {word}
        </button>
      ))}
    </nav>
  );
}
