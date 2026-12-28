import { Pic, useTinted } from "./pics.tsx";
import type { Chapter } from "../protocol.ts";
import { Shape } from "./shapes.tsx";

const SIDES = ["", "B-side", "C-side"];

/** The chapter's name as on the game's own chapter card: a ribbon in its colour, the emblem in front. */
export function Ribbon({ chapter, quiet = false }: { chapter: Chapter; quiet?: boolean }) {
  const ribbon = useTinted("areaselect/title", `#${chapter.base}`);
  const side = SIDES[chapter.side];
  return (
    <h1 className={`pointer-events-none relative flex h-[52px] max-w-full items-center transition-opacity duration-700 ${quiet ? "opacity-75" : ""}`}>
      <span
        className="flex h-[40px] min-w-0 items-center gap-2 pl-7 pr-[56px] font-display text-[18px] min-[460px]:pl-10 min-[460px]:text-[21px] text-white"
        style={
          ribbon
            ? {
                backgroundImage: `url("${ribbon}")`,
                backgroundSize: "auto 100%",
                backgroundPosition: "left center",
                backgroundRepeat: "no-repeat",
                transform: "scaleX(-1)",
              }
            : { background: `linear-gradient(90deg, #${chapter.base}, #${chapter.base} 80%, transparent)`, transform: "scaleX(-1)" }
        }
      >
        <span className="truncate outlined" style={{ transform: "scaleX(-1)" }}>
          {chapter.name}
          {side && <small className="ml-2 text-[16px] opacity-90">{side}</small>}
        </span>
      </span>
      <Pic name={chapter.emblem} size={52} className="absolute left-0 top-0 drop-shadow-[0_3px_4px_rgb(0_0_0/0.6)]">
        <Shape name="peak" size={36} />
      </Pic>
    </h1>
  );
}
