import { usePicture } from "../art/library.ts";
import { Lettering } from "./lettering.tsx";

export type TabKey = "now" | "food" | "craft" | "setup";
const TABS: { key: TabKey; label: string; icon: [string, string] }[] = [
  { key: "now", label: "Now", icon: ["hud", "tab_light"] },
  { key: "food", label: "Food", icon: ["hud", "tab_farm"] },
  { key: "craft", label: "Craft", icon: ["hud", "tab_tool"] },
];

/** Three planks along the bottom, with the game's own tab pictures, and a small one for Setup. */
export function TabBar({ active, onChange }: { active: TabKey | undefined; onChange: (key: TabKey) => void }) {
  return (
    <nav className="flex gap-2 px-2 pb-2">
      {TABS.map((tab) => (
        <Plank key={tab.key} label={tab.label} icon={tab.icon} on={tab.key === active} onClick={() => onChange(tab.key)} />
      ))}
      <button
        type="button"
        onClick={() => onChange("setup")}
        aria-current={active === "setup" ? "page" : undefined}
        className={`plank grid min-h-touch w-14 place-items-center rounded-[4px] border-2 border-black ${active === "setup" ? "brightness-[1.45] saturate-[1.15]" : "brightness-[0.8]"}`}
      >
        <svg viewBox="0 0 24 24" className="h-6 w-6 fill-[#fff3d6]" aria-hidden>
          <path
            d="M10.5 2h3l.5 3 2.500 1L19 4.500 21 7l-1.500 2.500.5 1.500h2v2.500l-2.500 1L21 17l-2 2.500-2.500-1.500-2.500 1-.5 3h-3L10 19l-2.500-1L5 19.500 3 17l1.500-2.500-2.500-1v-3l2.500-1L3 7l2-2.500L7.500 6 10 5ZM12 8.500a3.500 3.500 0 1 0 0 7 3.500 3.500 0 1 0 0-7Z"
            fillRule="evenodd"
          />
        </svg>
        <span className="sr-only" data-clip>
          Setup
        </span>
      </button>
    </nav>
  );
}

function Plank({ label, icon, on, onClick }: { label: string; icon: [string, string]; on: boolean; onClick: () => void }) {
  const url = usePicture(...icon);
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={on ? "page" : undefined}
      className={`plank relative flex min-h-touch flex-1 items-center justify-center gap-2 rounded-[4px] border-2 border-black ${on ? "brightness-[1.45] saturate-[1.15]" : "brightness-[0.8]"}`}
    >
      {url && <img src={url} alt="" className="h-9 w-9 object-contain" />}
      <Lettering text={label} size={34} colour={on ? "#fff3d6" : "#c9b48c"} />
    </button>
  );
}
