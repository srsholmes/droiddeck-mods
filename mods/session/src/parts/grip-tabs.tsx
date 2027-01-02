import wheel from "../art/wheel.webp";

export type Tab = "map" | "tasks" | "spots" | "setup";
const TABS = [
  ["map", "Map"],
  ["tasks", "Tasks"],
  ["spots", "Spots"],
] as const;

/** The tabs, scraped into a strip of grip tape. Setup is the wheel. */
export function GripTabs({ active, onChange }: { active: Tab; onChange: (tab: Tab) => void }) {
  return (
    <nav className="grip relative z-10 flex h-[54px] shrink-0 items-stretch">
      {TABS.map(([key, label]) => (
        <button
          key={key}
          type="button"
          aria-label={label}
          aria-current={active === key ? "page" : undefined}
          onClick={() => onChange(key)}
          className={`scraped relative flex-1 text-[28px] font-bold uppercase leading-none tracking-wide portrait:text-[24px] portrait:tracking-normal ${active === key ? "scraped-on" : ""}`}
        >
          {label}
        </button>
      ))}
      <button
        type="button"
        aria-label="Setup"
        aria-current={active === "setup" ? "page" : undefined}
        onClick={() => onChange("setup")}
        className={`scraped relative grid w-[76px] portrait:w-[64px] place-items-center ${active === "setup" ? "scraped-on" : ""}`}
      >
        <img src={wheel} alt="" width={40} height={40} className="drop-shadow-[2px_3px_2px_rgba(0,0,0,0.8)]" />
      </button>
    </nav>
  );
}
