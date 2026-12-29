import type { ReactNode } from "react";

export type TabKey = "map" | "status" | "hunt" | "setup";
const TABS: { key: TabKey; label: string; icon: ReactNode }[] = [
  { key: "map", label: "Map", icon: <path d="M2 5l6-2 8 2 6-2v16l-6 2-8-2-6 2zM8 3v16M16 5v16" /> },
  { key: "status", label: "Status", icon: <path d="M12 3a4.2 4.2 0 1 1 0 8.400a4.200 4.200 0 0 1 0-8.400zM4 21c0-5 3-7.500 8-7.500s8 2.500 8 7.500z" /> },
  { key: "hunt", label: "Hunt", icon: <path d="M10 3a7 7 0 1 1 0 14a7 7 0 0 1 0-14zM15 15l6 6" /> },
  { key: "setup", label: "Setup", icon: <path d="M3 6h10M19 6h2M16 3.500v5M3 12h3M12 12h9M9 9.500v5M3 18h9M18 18h3M15 15.500v5" /> },
];

/** Cardboard tabs: at the right edge, under the thumb, and at the bottom in portrait. */
export function Rail({ active, onChange }: { active: TabKey; onChange: (key: TabKey) => void }) {
  return (
    <nav className="flex shrink-0 gap-1 border-ink bg-ink p-1 portrait:h-16 portrait:border-t-[3px] landscape:w-[68px] landscape:flex-col landscape:border-l-[3px]">
      {TABS.map(({ key, label, icon }) => (
        <button
          key={key}
          type="button"
          aria-current={key === active ? "page" : undefined}
          onClick={() => onChange(key)}
          className={`flex flex-1 flex-col items-center justify-center gap-1 ${key === active ? "bg-danger text-[#fffdf0]" : "bg-panel text-ink shadow-[inset_-4px_-4px_0_rgb(200_170_110/0.7)]"}`}
        >
          <svg viewBox="0 0 24 24" className="h-7 w-7 fill-none stroke-current" strokeWidth={2.4} strokeLinejoin="round" strokeLinecap="round" aria-hidden>
            {icon}
          </svg>
          <span className="text-[15px] font-bold leading-none">{label}</span>
        </button>
      ))}
    </nav>
  );
}
