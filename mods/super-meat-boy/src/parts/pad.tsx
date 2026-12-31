import { numberOf } from "../logic/levels.ts";
import type { Pad } from "../logic/save.ts";
import { APlus, Bandage, Lock, Warp } from "./icons.tsx";
import { Slab } from "./slab.tsx";

/** One level. `here`: the one picked in the game; `shown`: the one the panel beside tells about. */
export function PadButton({ pad, here, shown, onPick }: { pad: Pad; here: boolean; shown: boolean; onPick: () => void }) {
  const shut = pad.open === false;
  const words = [numberOf(pad), pad.beaten ? "beaten" : shut ? "shut" : "not beaten", pad.aPlus && "A+"].filter(Boolean).join(", ");
  return (
    <button
      type="button"
      aria-label={words}
      aria-pressed={shown}
      onClick={onPick}
      className={`relative min-h-touch min-w-touch ${here ? "pad-here" : ""} ${shown ? "pad-shown" : ""}`}
    >
      <Slab seed={pad.level * 3 + pad.world + pad.chapter} blood={pad.beaten} dim={shut} />
      <span className="absolute inset-x-0 top-[8%] text-center text-[25px] leading-none">{pad.level + 1}</span>
      <span className="absolute inset-x-1 bottom-[9%] flex h-[24px] items-center justify-center gap-[2px]">
        {shut && <Lock className="h-5 w-5 text-ink/80" />}
        {pad.aPlus && <APlus className="h-[21px] w-[24px]" />}
        {pad.bandage && <Bandage className="h-[21px] w-[21px]" />}
        {(pad.warp || pad.hidden) && <Warp className="h-[18px] w-[18px]" hidden={pad.hidden} />}
      </span>
    </button>
  );
}
