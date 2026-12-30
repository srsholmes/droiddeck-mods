import type { CSSProperties, ReactNode } from "react";
import { usePicture } from "../art/index.tsx";

/** The game has no icon for these tabs. */
const Drawn = ({ children }: { children: ReactNode }) => (
  <svg aria-hidden viewBox="0 0 24 24" className="h-9 w-9 fill-none stroke-current" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
    {children}
  </svg>
);
const Bolt = () => (
  <Drawn>
    <path d="M13.5 2.5 5 13.5h6l-1.5 8L19 10h-6.2z" />
  </Drawn>
);
const Gear = () => (
  <Drawn>
    <circle cx="12" cy="12" r="3.4" />
    <circle cx="12" cy="12" r="7" />
    <path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2" />
  </Drawn>
);

export type Tab = "now" | "party" | "boost" | "setup";
const TABS: { key: Tab; label: string; file?: string; drawn?: ReactNode }[] = [
  { key: "now", label: "Now", file: "now.png" },
  { key: "party", label: "Party", file: "party.png" },
  { key: "boost", label: "Boost", drawn: <Bolt /> },
  { key: "setup", label: "Setup", drawn: <Gear /> },
];

/** @param boosted Something is switched on in the game: the tab says so, whichever screen is open. */
export function Rail({ tab, onChange, boosted }: { tab: Tab; onChange: (tab: Tab) => void; boosted: boolean }) {
  const stone = usePicture("stone.png");
  return (
    <nav
      className="rail z-10 flex w-[73px] shrink-0 flex-col border-l-2 border-[#8f9a99]"
      style={stone ? ({ "--texture": `url("${stone}")` } as CSSProperties) : undefined}
    >
      {TABS.map((t) => (
        <RailButton
          key={t.key}
          label={t.key === "boost" && boosted ? "On" : t.label}
          file={t.file}
          drawn={t.drawn}
          on={t.key === tab}
          lit={t.key === "boost" && boosted}
          onClick={() => onChange(t.key)}
        />
      ))}
    </nav>
  );
}

function RailButton(props: { label: string; file: string | undefined; drawn: ReactNode; on: boolean; lit: boolean; onClick: () => void }) {
  const picture = usePicture(props.file ?? "");
  return (
    <button
      type="button"
      aria-current={props.on ? "page" : undefined}
      onClick={props.onClick}
      className={`flex flex-1 flex-col items-center justify-center gap-2 border-b-2 border-t border-b-black border-t-[#7d8786] text-[20px] ${props.lit ? "!text-accent" : "text-[#b4bab8]"}`}
    >
      {props.drawn}
      {picture && <img src={picture} alt="" className={`h-10 w-11 object-contain ${props.on ? "" : "opacity-60"}`} />}
      {props.label}
    </button>
  );
}
