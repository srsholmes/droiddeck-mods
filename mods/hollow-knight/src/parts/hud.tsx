import { Pic } from "../art/pictures.tsx";
import { Geo, Mask, Vessel } from "./ornaments.tsx";
import type { Knight } from "../protocol.ts";

const VESSEL = 33;

/** Masks, soul and Geo, readable from the corner of the eye. */
export function Hud({ knight }: { knight: Knight }) {
  const last = knight.health === 1 && knight.blue === 0;
  const many = knight.maxHealth + knight.blue;
  const size = many > 11 ? 23 : many > 9 ? 27 : 32;
  return (
    <header className="flex items-center gap-2 px-3 pt-2">
      <div
        role="meter"
        aria-label="Soul"
        aria-valuenow={knight.soul + knight.reserve}
        aria-valuemin={0}
        aria-valuemax={knight.soulMax + knight.reserveMax}
        className="flex shrink-0 items-center"
      >
        <Vessel size={52} part={knight.soul / 99} />
        <span className="flex flex-col gap-0.5">
          {Array.from({ length: Math.round(knight.reserveMax / VESSEL) }, (_, i) => {
            const part = Math.min(1, Math.max(0, knight.reserve / VESSEL - i));
            return (
              <i
                key={i}
                className="h-3 w-3 rounded-full border border-accent/70"
                style={{ background: `linear-gradient(0deg, rgb(var(--ink)) ${part * 100}%, rgb(var(--ground)) ${part * 100}%)` }}
              />
            );
          })}
        </span>
      </div>
      <div
        role="meter"
        aria-label="Masks"
        aria-valuenow={knight.health}
        aria-valuemin={0}
        aria-valuemax={knight.maxHealth}
        className="flex flex-1 flex-wrap gap-y-0.5"
      >
        {Array.from({ length: knight.maxHealth }, (_, i) => (
          <span key={i} className={last && i === 0 ? "last-mask" : i < knight.health ? "" : "opacity-60"}>
            {i < knight.health ? (
              <Pic name="ui:mask" size={size}>
                <Mask size={size} state="full" />
              </Pic>
            ) : (
              <span className="grid place-items-center" style={{ width: size, height: size }}>
                <Mask size={size * 0.86} state="empty" />
              </span>
            )}
          </span>
        ))}
        {Array.from({ length: knight.blue }, (_, i) => (
          <span key={i} className="grid place-items-center" style={{ width: size, height: size }}>
            <Mask size={size * 0.92} state="blue" />
          </span>
        ))}
      </div>
      <p className="flex shrink-0 items-center gap-1.5 font-display text-2xl font-semibold tabular-nums" aria-label={`${knight.geo} Geo`}>
        <Pic name="ui:geo" size={28}>
          <Geo size={26} />
        </Pic>
        {knight.geo.toLocaleString("en")}
      </p>
    </header>
  );
}
