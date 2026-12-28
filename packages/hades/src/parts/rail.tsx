import type { Tab } from "../logic/view.ts";

interface Entry {
  key: Tab;
  label: string;
}
const TABS: Entry[] = [
  { key: "now", label: "Now" },
  { key: "build", label: "Build" },
  { key: "boss", label: "Boss" },
  { key: "setup", label: "Setup" },
];
/** Without hints a boss is shown only while it is fought, which Now does. */
const PLAIN: Entry[] = [
  { key: "now", label: "Now" },
  { key: "build", label: "Boons" },
  { key: "setup", label: "Setup" },
];

/** Thumb-sized tabs down the right side. Now follows the game by itself; while another tab is held it says how to get back. */
export function Rail({
  hints,
  active,
  held,
  paused = false,
  onTap,
}: {
  hints: boolean;
  active: Tab;
  held: boolean;
  paused?: boolean;
  onTap: (tab: Tab) => void;
}) {
  return (
    <nav className="absolute inset-y-0 right-0 z-20 flex w-16 flex-col">
      <div className="rail absolute inset-y-0 -left-3 right-0 -z-10" />
      {paused && <p className="bg-ink py-1 text-center text-[17px] font-extrabold leading-5 text-black [text-shadow:none]">Paused</p>}
      {(hints ? TABS : PLAIN).map(({ key, label }) => (
        <button
          key={key}
          type="button"
          aria-current={key === active ? "page" : undefined}
          onClick={() => onTap(key)}
          className={`relative isolate flex flex-1 flex-col items-center justify-center text-[20px] font-bold leading-5 ${key === active ? "tab-lit text-tab" : "text-ink"}`}
        >
          {label}
          {held && key === "now" && <span className="pt-0.5 text-center text-[17px] font-bold leading-4 text-good">Follow game</span>}
        </button>
      ))}
    </nav>
  );
}
