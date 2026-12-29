import { live } from "@mods/hollow/live";
import { Pic } from "../art/pictures.tsx";
import { useTopic } from "../companion.ts";
import type { Hornet } from "../protocol.ts";
import { places } from "../settings.ts";
import { Mask, Rosary, Shard, Spool } from "./ornaments.tsx";

/** For the tabs without a Hud of their own: what the game does not show above has to be on every one of them. */
export function Strip() {
  const hornet = live(useTopic("status"), "hornet", useTopic("hornet"));
  const hidden = places.useHiddenAbove();
  return hornet && <Hud hornet={hornet} health={hidden.includes("health")} money={hidden.includes("money")} />;
}

interface HudProps {
  hornet: Hornet;
  /** Which parts to show. */
  health: boolean;
  money: boolean;
}

/** Masks, silk and money, readable from the corner of the eye. */
export function Hud({ hornet, health, money }: HudProps) {
  if (!health && !money) return null;
  return (
    <header className={`flex shrink-0 items-center gap-3 px-3 pt-2 ${health ? "" : "justify-end"}`}>
      {health && <Health hornet={hornet} />}
      {money && (
        <div className={`flex shrink-0 font-display text-xl font-semibold leading-6 tabular-nums ${health ? "flex-col items-start" : "gap-4"}`}>
          <p className="flex items-center gap-1.5" aria-label={`${hornet.rosaries} rosaries`}>
            <Pic name="ui:rosary" size={22}>
              <Rosary size={20} />
            </Pic>
            {hornet.rosaries.toLocaleString("en")}
          </p>
          <p className="flex items-center gap-1.5" aria-label={`${hornet.shards} shell shards`}>
            <Pic name="ui:shard" size={22}>
              <Shard size={20} />
            </Pic>
            {hornet.shards.toLocaleString("en")}
          </p>
        </div>
      )}
    </header>
  );
}

function Health({ hornet }: { hornet: Hornet }) {
  const last = hornet.health === 1 && hornet.blue === 0;
  const many = hornet.maxHealth + hornet.blue;
  const size = many > 11 ? 23 : many > 9 ? 27 : 32;
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-1">
      <div
        role="meter"
        aria-label="Masks"
        aria-valuenow={hornet.health}
        aria-valuemin={0}
        aria-valuemax={hornet.maxHealth}
        className="flex flex-wrap gap-y-0.5"
      >
        {Array.from({ length: hornet.maxHealth }, (_, i) => (
          <span key={i} className={last && i === 0 ? "last-mask" : i < hornet.health ? "" : "opacity-60"}>
            {i < hornet.health ? (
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
        {Array.from({ length: hornet.blue }, (_, i) => (
          <span key={i} className="grid place-items-center" style={{ width: size, height: size }}>
            <Mask size={size * 0.92} state="blue" />
          </span>
        ))}
      </div>
      <div role="meter" aria-label="Silk" aria-valuenow={hornet.silk} aria-valuemin={0} aria-valuemax={hornet.silkMax}>
        <Spool silk={hornet.silk} most={hornet.silkMax} />
      </div>
    </div>
  );
}
