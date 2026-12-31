import type { Data } from "../logic/view.ts";
import { Digits } from "./piece.tsx";
import { Bars, Emeralds, Head, SmallRing } from "./things.tsx";

interface Props {
  player: Data<"player"> | undefined;
  save: Data<"save"> | undefined;
  /** The save was not found. */
  lost: boolean;
  encore: boolean;
  /** Time Attack: played without a save, with one life. */
  attack: boolean;
}
/** Below the map: lives, the seven emeralds, and what is missing to the next extra life. */
export function Strip({ player, save, lost, encore, attack }: Props) {
  if (attack)
    return (
      <footer className="strip fits relative flex h-[62px] shrink-0 items-center gap-4 pl-2 pr-3">
        {player && <Head who={player.who} />}
        <Bars />
        <span className="text-[17px] leading-5 text-muted">Time Attack: no emeralds, no extra lives</span>
      </footer>
    );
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
