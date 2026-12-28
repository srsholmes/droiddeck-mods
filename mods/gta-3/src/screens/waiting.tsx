import type { Road } from "@mods/gta-de";
import { Picture } from "@mods/gta-de/react";
import { NightSky } from "../parts/night-sky.tsx";

export function WaitingScreen({ road: { title, text, stops } }: { road: Road }) {
  const trouble = stops.some((s) => s.mark === "failed");
  return (
    <div className="relative min-h-0 flex-1 overflow-hidden" data-clip>
      <Picture name="T_GTA-3-LOADING-4_BC" instead={<NightSky />} className="absolute inset-0 h-full w-full" fit="cover" at="80% 30%" />
      <div className="rain absolute inset-0" />
      <Picture
        name="T_UI_Logo_GTA3_BC"
        className="absolute left-1 top-0 w-36 portrait:w-52"
        instead={<p className="inked absolute left-5 top-4 text-4xl">GTA III</p>}
      />
      <div className="absolute bottom-0 left-0 w-[25.5rem] max-w-full pb-3 pl-5 pr-14 pt-7">
        <div className="absolute inset-0 -translate-y-1.5 translate-x-1.5 bg-black/50 [clip-path:polygon(0_10%,100%_0,92%_100%,0_100%)]" />
        <div className="absolute inset-0 bg-ground [clip-path:polygon(0_10%,100%_0,92%_100%,0_100%)]" />
        <div className="relative">
          <h1 className="text-[28px] leading-8">{title}</h1>
          <p className={`mt-1 text-base leading-5 ${trouble ? "text-accent" : "text-muted"}`}>{text}</p>
          <ol className="mt-3 space-y-1.5">
            {stops.map(({ name, mark }) => (
              <li key={name} className={`flex items-center gap-3 text-base ${mark === "done" ? "text-ink" : mark === "todo" ? "text-muted" : "text-accent"}`}>
                <svg className="h-7 w-7 shrink-0" viewBox="0 0 28 28" aria-hidden>
                  <path d="M4 2H28L24 26H0Z" fill={mark === "done" ? "#f4f1e8" : mark === "todo" ? "#2a3b49" : "#f2a81d"} />
                  {mark === "done" && <path d="M7 14 12 20 21 8" stroke="#070b10" strokeWidth="4" fill="none" />}
                  {mark === "failed" && <path d="M8 8 20 20M20 8 8 20" stroke="#070b10" strokeWidth="4" fill="none" />}
                </svg>
                {name}
              </li>
            ))}
          </ol>
        </div>
      </div>
    </div>
  );
}
