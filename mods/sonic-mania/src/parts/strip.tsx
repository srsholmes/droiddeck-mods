import type { Data } from "../logic/view.ts";
import { Digits } from "./piece.tsx";
import { Bars, Emeralds, Head, SmallRing } from "./things.tsx";

/** Below the map: lives, the seven emeralds, and what is missing to the next extra life. */
export function Strip({ player, save, lost, encore }: { player: Data<"player"> | undefined; save: Data<"save"> | undefined; lost: boolean; encore: boolean }) {
  return (
    <footer className="strip fits relative flex h-[62px] shrink-0 items-center justify-between pl-2 pr-3">
      <span className="flex min-w-[52px] items-center gap-[7px]">
        {player && <Head who={player.who} />}
        {player?.lives !== undefined && <Digits value={player.lives} size={3} />}
      </span>
      <Bars />
      {save ? (
        <Emeralds won={save.emeralds} size={3} />
      ) : (
        <span className="w-[200px] text-[16px] leading-5 text-muted">{lost ? "Your emeralds could not be read" : "Looking for your emeralds"}</span>
      )}
      <Bars />
      {encore ? (
        <span className="whitespace-nowrap text-[15px] leading-[18px] text-muted">
          Encore Mode:
          <br />
          no extra lives
        </span>
      ) : (
        <span className="to-life flex gap-2.5">
          {player?.ringsToLife !== undefined && (
            <span className="w-[58px]">
              <span className="flex h-[15px] items-center gap-1">
                <SmallRing />
                <Digits value={player.ringsToLife} />
              </span>
              <span className="mt-1.5 block whitespace-nowrap text-[15px] leading-4 text-muted">to 1-up</span>
            </span>
          )}
          {player?.pointsToLife !== undefined && (
            <span className="wide-only">
              <span className="flex h-[15px] items-center">
                <Digits value={player.pointsToLife} />
              </span>
              <span className="mt-1.5 block whitespace-nowrap text-[15px] leading-4 text-muted">pts to 1-up</span>
            </span>
          )}
        </span>
      )}
    </footer>
  );
}
