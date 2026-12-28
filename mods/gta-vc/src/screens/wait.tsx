import type { Road } from "@mods/gta-de";
import { Picture } from "@mods/gta-de/react";
import { Backdrop } from "../parts/drawings.tsx";

/** Before there is anything to show: what it waits for. */
export function WaitScreen({ road }: { road: Road }) {
  return (
    <main className="absolute inset-0 text-white">
      <Backdrop />
      <Picture name="T_UI_Logo_VC_BC" className="absolute right-4 top-2 h-[205px] w-[205px]" />
      <div className="absolute inset-x-4 bottom-4">
        <h1 className="edged text-[36px] leading-none">{road.title}</h1>
        <p className="mt-3 rounded-xl border-[3px] border-ink bg-ground px-3 py-1.5 text-[18px] font-bold leading-tight text-ink">{road.text}</p>
      </div>
    </main>
  );
}
