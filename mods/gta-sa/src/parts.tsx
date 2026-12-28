import { Picture } from "@mods/gta-de/react";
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

/** One of the game's loading paintings behind a screen; without it, a skyline of our own. */
export function Painting({ name, at }: { name: string; at: string }) {
  return (
    <div data-clip className="absolute inset-0 overflow-hidden bg-[#ebedc8]">
      <Picture name={name} fit="cover" at={at} className="absolute inset-0 h-full w-full" instead={<Skyline />} />
    </div>
  );
}

function Skyline() {
  return (
    <svg viewBox="0 0 470 405" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 h-full w-full" aria-hidden>
      <rect width="470" height="405" fill="#ebedc8" />
      <circle cx="352" cy="150" r="58" fill="#f6e3b5" />
      <path d="M0 250h30v-30h36v18h28v-60h34v44h30v-22h44v50h26v-92h12v-22h26v114h32v-46h40v30h26v-70h44v52h30v-24h32v223H0z" fill="#d2deb2" />
      <path d="M0 300h48v-34h40v20h52v-48h38v62h44v-26h56v40h40v-66h46v44h50v-30h56v143H0z" fill="#b9cf9a" />
      <path d="M0 405v-62c90-18 180-8 260-4s150-14 210-8v74z" fill="#e6cf98" stroke="#1b1812" strokeWidth="4" />
      <g fill="none" stroke="#1b1812" strokeLinecap="round">
        <path d="M408 400c-8-70-6-130 8-196" strokeWidth="13" />
        <path
          d="M416 204c-22-24-50-26-72-8M416 204c-18-4-46 10-54 36M416 204c-4-26 6-48 26-58M416 204c22-20 40-18 54-4M416 204c20 2 36 18 42 42M416 204c-16-22-34-40-56-40"
          strokeWidth="11"
        />
      </g>
    </svg>
  );
}

/** A weapon as the game draws it, or its name. */
export function Gun({ art, name, className, bare }: { art: string; name: string; className: string; bare?: boolean }) {
  return (
    <Picture
      name={`T_${art}_BC`}
      className={className}
      instead={
        bare ? null : (
          <span className={`flex items-center justify-center break-words text-center text-[14px] font-bold leading-none tracking-tight ${className}`}>
            {name}
          </span>
        )
      }
    />
  );
}
