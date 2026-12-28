import type { CSSProperties } from "react";
import { usePicture } from "../art/index.tsx";

export type Tab = "now" | "party" | "setup";
const TABS: { key: Tab; label: string; file: string }[] = [
  { key: "now", label: "Now", file: "now.png" },
  { key: "party", label: "Party", file: "party.png" },
  { key: "setup", label: "Setup", file: "" },
];

export function Rail({ tab, onChange }: { tab: Tab; onChange: (tab: Tab) => void }) {
  const stone = usePicture("stone.png");
  return (
    <nav
      className="rail z-10 flex w-[73px] shrink-0 flex-col border-l-2 border-[#8f9a99]"
      style={stone ? ({ "--texture": `url("${stone}")` } as CSSProperties) : undefined}
    >
      {TABS.map((t) => (
        <RailButton key={t.key} label={t.label} file={t.file} on={t.key === tab} onClick={() => onChange(t.key)} />
      ))}
    </nav>
  );
}

/** The game has no icon for this tab. */
const Gear = () => (
  <svg aria-hidden viewBox="0 0 24 24" className="h-9 w-9 fill-none stroke-current" strokeWidth="2.4" strokeLinecap="round">
    <circle cx="12" cy="12" r="3.4" />
    <circle cx="12" cy="12" r="7" />
    <path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2" />
  </svg>
);

function RailButton({ label, file, on, onClick }: { label: string; file: string; on: boolean; onClick: () => void }) {
  const picture = usePicture(file);
  return (
    <button
      type="button"
      aria-current={on ? "page" : undefined}
      onClick={onClick}
      className="flex flex-1 flex-col items-center justify-center gap-2 border-b-2 border-t border-b-black border-t-[#7d8786] text-[20px] text-[#b4bab8]"
    >
      {!file && <Gear />}
      {picture && <img src={picture} alt="" className={`h-10 w-11 object-contain ${on ? "" : "opacity-60"}`} />}
      {label}
    </button>
  );
}
