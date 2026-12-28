import { usePicture } from "../art/library.ts";
import { Lettering } from "./lettering.tsx";

export type TabKey = "now" | "food" | "craft";
const TABS: { key: TabKey; label: string; icon: [string, string] }[] = [
  { key: "now", label: "Now", icon: ["hud", "tab_light"] },
  { key: "food", label: "Food", icon: ["hud", "tab_farm"] },
  { key: "craft", label: "Craft", icon: ["hud", "tab_tool"] },
];

/** Three planks along the bottom, with the game's own tab pictures. */
export function TabBar({ active, onChange }: { active: TabKey | undefined; onChange: (key: TabKey) => void }) {
  return (
    <nav className="flex gap-2 px-2 pb-2">
      {TABS.map((tab) => (
        <Plank key={tab.key} label={tab.label} icon={tab.icon} on={tab.key === active} onClick={() => onChange(tab.key)} />
      ))}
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
