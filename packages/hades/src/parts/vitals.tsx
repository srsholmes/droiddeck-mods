import type { ReactNode } from "react";
import { useArt } from "../art/react.ts";
import { useDisplay, type Display } from "../display.ts";
import type { Run } from "../protocol.ts";
import { Sprite } from "./pictures.tsx";

/** What stands beside the Death Defiance icon: "x3", nothing for the last one, and undefined, so no icon either, when none is left. */
export const besideLife = (lives: number | undefined): string | undefined => (lives ? (lives > 1 ? `x${lives}` : "") : undefined);

/** How you are doing: the bars, what is left of Death Defiance, the money and where you are. */
export function Vitals({ run }: { run: Run }) {
  const { shows, onlyHere } = useDisplay();
  const place = run.biomeName ?? (run.depth !== undefined ? `Chamber ${run.depth}` : "");
  return (
    <section className="flex items-center gap-2">
      {run.hex !== undefined && (
        <div data-clip className="moon relative h-14 w-14 shrink-0 overflow-hidden" role="meter" aria-label="Hex" aria-valuenow={Math.round(run.hex * 100)}>
          <div className="absolute inset-0 rounded-full" style={{ background: "#0b1626f0", transform: `translateX(${-run.hex * 104}%)` }} />
        </div>
      )}
      {shows.health && (
        <>
          <div className="min-w-0 flex-1 space-y-1">
            <Health run={run} />
            <Magick run={run} />
            <Call run={run} />
          </div>
          <Lives run={run} />
        </>
      )}
      {/* Without the bars beside it this is one line. */}
      <div className={`text-[19px] font-bold leading-[23px] ${shows.health ? "" : "flex items-center gap-4"}`}>
        <p>{place}</p>
        {shows.money && <Money run={run} rerolls={onlyHere.money} stacked={shows.health} />}
      </div>
    </section>
  );
}

/** Upright the page is too narrow for all of it in one line. */
const TALL = { strip: "h-10 portrait:h-[76px]", above: "bottom-10 portrait:bottom-[76px]" };
const LOW = { strip: "h-10", above: "bottom-10" };
const heights = ({ onlyHere }: Display) => (onlyHere.health && onlyHere.money ? TALL : LOW);
/** Where a screen ends that has the strip below it. */
export const aboveStrip = (display: Display): string => heights(display).above;

/** One slim line below any screen: only what the player has taken off the game's own screen. */
export function Strip({ run }: { run: Run }) {
  const display = useDisplay();
  const { onlyHere } = display;
  return (
    <section
      aria-label="How you are doing"
      className={`border-rim absolute bottom-0 left-0 right-16 flex flex-wrap content-center items-center gap-x-2 gap-y-1 border-t bg-ground px-2 text-[19px] font-bold ${heights(display).strip}`}
    >
      {onlyHere.health && (
        <>
          <div className="min-w-0 flex-[3]">
            <Health run={run} slim />
          </div>
          {(run.mana !== undefined || run.call !== undefined) && (
            <div className="min-w-0 flex-[2]">
              <Magick run={run} slim />
              <Call run={run} />
            </div>
          )}
          <Lives run={run} size={30} />
        </>
      )}
      {onlyHere.health && onlyHere.money && <i className="hidden basis-full portrait:block" />}
      {onlyHere.money && <Money run={run} rerolls />}
    </section>
  );
}

/** While a boon hides the health, the game draws a full bar and no number. So does this. */
function Health({ run: { hp, maxHp, hpHidden, armor }, slim }: { run: Run; slim?: boolean }) {
  if (hpHidden)
    return (
      <Bar label="Health" kind="bar-health" share={1} slim={slim}>
        ? <Small>hidden{!slim && <span className="portrait:hidden"> by a boon</span>}</Small>
        {armor !== undefined && <Small>+{armor}</Small>}
      </Bar>
    );
  if (hp === undefined || maxHp === undefined) return null;
  const low = maxHp > 0 && hp / maxHp < 0.3;
  return (
    <Bar label="Health" kind="bar-health" value={hp} max={maxHp} share={maxHp > 0 ? hp / maxHp : 0} slim={slim}>
      {hp}
      {/* The slim bar has no room for all of it. */}
      {!(slim && low) && <Small>/ {maxHp}</Small>}
      {armor !== undefined && <Small>+{armor}</Small>}
      {low && <small className="ml-2 bg-white px-1 text-[17px] text-black [text-shadow:none]">Low</small>}
    </Bar>
  );
}

function Magick({ run: { mana, maxMana }, slim }: { run: Run; slim?: boolean }) {
  if (mana === undefined || maxMana === undefined) return null;
  return (
    <Bar label="Magick" kind="bar-magick" value={mana} max={maxMana} share={maxMana > 0 ? mana / maxMana : 0} slim={slim}>
      {mana}
      <Small>/ {maxMana}</Small>
    </Bar>
  );
}

function Call({ run: { call } }: { run: Run }) {
  if (call === undefined) return null;
  return (
    <div role="meter" aria-label="Call" aria-valuenow={Math.round(call * 100)} className="bar h-3 !border">
      <div className="bar-call h-full" style={{ width: `${call * 100}%` }} />
    </div>
  );
}

function Lives({ run, size = 40 }: { run: Run; size?: number }) {
  const { plan } = useArt();
  const lives = besideLife(run.lives);
  if (lives === undefined) return null;
  return (
    <span className="flex shrink-0 items-center text-xl font-extrabold">
      <Sprite name={plan.life} size={size} instead={<span className="mr-1 text-bad">♥</span>} />
      {lives}
    </span>
  );
}

/** Rerolls only when they are nowhere else: the game shows them with the money. */
function Money({ run: { gold, rerolls }, rerolls: withRerolls, stacked }: { run: Run; rerolls: boolean; stacked?: boolean }) {
  const { plan } = useArt();
  return (
    <div className={`shrink-0 whitespace-nowrap ${stacked ? "" : "flex items-center gap-3"}`}>
      {gold !== undefined && (
        <p className="flex items-center gap-1">
          <Sprite name={plan.coin} size={22} instead={<span className="h-4 w-4 rounded-full bg-[#e3b34a]" />} />
          {gold}
        </p>
      )}
      {withRerolls && rerolls !== undefined && rerolls > 0 && (
        <p>
          {rerolls} {rerolls === 1 ? "reroll" : "rerolls"}
        </p>
      )}
    </div>
  );
}

const Small = ({ children }: { children: ReactNode }) => <small className="ml-1 text-[17px]">{children}</small>;

/** Without a value the bar is full and stands for "unknown". */
function Bar({
  label,
  kind,
  value,
  max,
  share,
  slim,
  children,
}: {
  label: string;
  kind: string;
  value?: number;
  max?: number;
  share: number;
  slim?: boolean;
  children: ReactNode;
}) {
  return (
    <div role="meter" aria-label={label} aria-valuenow={value} aria-valuemin={0} aria-valuemax={max} className={`bar ${slim ? "h-7" : "h-[30px]"}`}>
      <div className={`absolute inset-y-0 left-0 ${kind}`} style={{ width: `${Math.min(100, share * 100)}%` }} />
      <b
        className={`absolute inset-y-0 flex items-center whitespace-nowrap font-extrabold leading-none ${slim ? "left-1.5 text-[20px]" : "left-2.5 text-[22px]"}`}
      >
        {children}
      </b>
    </div>
  );
}
