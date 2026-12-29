import type { Tab } from "../logic/view.ts";

const TABS: { key: Tab; label: string; icon?: string }[] = [
  {
    key: "battle",
    label: "Battle",
    icon: "M4 3l13 12 3-1 1 2-2 2 3 4-2 2-4-3-2 2-2-1 1-3L3 6zM22 3l-7 7 2 2 6-6zM11 14l-3 3-3-1-1 2 2 2-3 3 2 2 4-3 2 2 2-1-1-3 3-3z",
  },
  { key: "journey", label: "Journey", icon: "M13 1c4 5 4 8 1 11v11h-2V12C9 9 9 6 13 1zM8 10c-4 2-6 6-6 12h3c0-4 1-7 4-9zM18 10c4 2 6 6 6 12h-3c0-4-1-7-4-9z" },
  {
    key: "party",
    label: "Party",
    icon: "M13 3a4 4 0 110 8 4 4 0 010-8zM5 7a3 3 0 110 6 3 3 0 010-6zM21 7a3 3 0 110 6 3 3 0 010-6zM7 23c0-7 2-11 6-11s6 4 6 11zM1 23c0-5 1-8 4-8l2 1c-1 2-2 4-2 7zM25 23c0-5-1-8-4-8l-2 1c1 2 2 4 2 7z",
  },
  { key: "setup", label: "Setup" },
];

/** Down the right side; along the bottom when the screen is upright. The open one is lit and green, as in the game. */
export function Rail({ open, onTap }: { open: Tab; onTap: (tab: Tab) => void }) {
  return (
    <nav className="rail">
      {TABS.map(({ key, label, icon }) => (
        <button
          key={key}
          type="button"
          aria-current={key === open ? "page" : undefined}
          onClick={() => onTap(key)}
          className={`tab ${key === open ? "tab-open" : ""} ${icon ? "" : "tab-small"}`}
        >
          {icon && (
            <svg viewBox="0 0 26 26" className="h-8 w-8" fill="currentColor">
              <path d={icon} />
            </svg>
          )}
          <span>{label}</span>
        </button>
      ))}
    </nav>
  );
}
