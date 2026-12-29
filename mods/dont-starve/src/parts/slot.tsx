import { usePicture } from "../art/library.ts";
import { freshness } from "../logic/food.ts";

const FRESH = { fresh: "rgb(82 122 34 / 0.85)", stale: "rgb(206 142 26 / 0.85)", spoiled: "rgb(168 30 14 / 0.88)" };

interface Props {
  id: string;
  name?: string;
  image?: string;
  /** Small number in the corner. */
  count?: string;
  fresh?: number;
  /** Something you still need: on the game's red slot. */
  missing?: boolean;
  size?: number;
}

/** A thing on the game's parchment slot. Without the picture its name stands in the slot. */
export function Slot({ id, name = id, image, count, fresh, missing, size = 56 }: Props) {
  const paper = usePicture("hud", missing ? "resource_needed" : "inv_slot");
  const thing = usePicture("inventoryimages", image ?? id);
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} title={name}>
      {paper ? (
        <img src={paper} alt="" className="absolute inset-0 h-full w-full" />
      ) : (
        <div
          className="absolute inset-0 rounded-[3px] border-2 border-[#3a2716]"
          style={{ background: missing ? "#8e2a1c" : "radial-gradient(#e9d3ab, #a88660)" }}
        />
      )}
      {fresh !== undefined && (
        <div className="absolute inset-[9%] overflow-hidden">
          <div className="absolute inset-x-0 bottom-0" style={{ height: `${fresh * 100}%`, background: FRESH[freshness(fresh)] }} />
        </div>
      )}
      {thing ? (
        <img src={thing} alt="" className="absolute inset-[8%] h-[84%] w-[84%] object-contain drop-shadow-[0_2px_1px_rgb(0_0_0/0.5)]" />
      ) : (
        <span
          className="absolute inset-[8%] flex items-center justify-center overflow-hidden break-words text-center text-[10px] font-bold leading-none text-[#22150b]"
          data-clip
        >
          {name}
        </span>
      )}
      {count && <span className="inked absolute bottom-[2px] right-[4px] text-[15px] font-bold leading-none text-white">{count}</span>}
    </div>
  );
}
