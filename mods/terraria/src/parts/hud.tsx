import type { Me, World } from "../protocol.ts";
import { BIOMES } from "../data/words.ts";
import { clockText } from "../logic/clock.ts";
import { Pic } from "../art/pictures.tsx";
import { places, useSettings } from "../settings.ts";

/** Hearts and stars as in the game, the place, and the time of day. On every tab, and lower without life and mana. */
export function Hud({ me, world }: { me: Me | undefined; world: World | undefined }) {
  const settings = useSettings();
  const clock = world && clockText(world, settings.hints && settings.clock);
  const health = places.useOnPage("health");
  const low = health && me && !me.dead && me.life <= me.lifeMax * 0.3;
  return (
    <header className={`panel ${low ? "red" : ""} flex ${health ? "h-[54px]" : "h-[46px]"} shrink-0 items-center gap-2 px-2.5`}>
      {me && health && (
        <>
          <Units name="Heart" plain="#e0343c" value={me.life} max={me.lifeMax} worth={20} label="Life" beat={low === true} />
          <strong className="w-[4.4ch] text-center font-display text-[27px] leading-none">{me.life}</strong>
          <div className="text-[15px] leading-[19px]">
            <Row pic="Mana" plain="#4a6cf0" text={me.mana} label="Mana" />
            <Row pic="Item_156" plain="#9fb2d8" text={me.defense} label="Defence" />
          </div>
        </>
      )}
      {me && !health && <Row pic="Item_156" plain="#9fb2d8" text={me.defense} label="Defence" large />}
      <div className={`min-w-0 flex-1 text-center ${health ? "" : "flex items-baseline justify-center gap-3"}`}>
        <p className="truncate font-display text-[19px] leading-tight">{me ? (BIOMES[me.biome] ?? "Somewhere new") : (world?.name ?? "")}</p>
        {clock && <p className="text-base leading-none text-accent">{clock}</p>}
        {!clock && world && <p className="text-[15px] leading-none text-accent">{world.day ? "Day" : "Night"}</p>}
      </div>
      {world && <Dial world={world} exact={clock !== undefined} />}
    </header>
  );
}

const Row = ({ pic, plain, text, label, large = false }: { pic: string; plain: string; text: number; label: string; large?: boolean }) => (
  <span role="img" aria-label={`${label} ${text}`} className={`flex items-center gap-1 ${large ? "min-w-[70px] text-[20px]" : ""}`}>
    <Pic name={pic} size={large ? 24 : 17}>
      <i className="h-3 w-3 rotate-45 rounded-sm" style={{ background: plain }} />
    </Pic>
    {text}
  </span>
);

/** Up to twenty hearts in two rows; the last one is partly filled. */
function Units({
  name,
  plain,
  value,
  max,
  worth,
  label,
  beat,
}: {
  name: string;
  plain: string;
  value: number;
  max: number;
  worth: number;
  label: string;
  beat: boolean;
}) {
  // Above 400 the game keeps twenty hearts and makes each worth more.
  const count = Math.max(1, Math.min(20, Math.ceil(max / worth)));
  const each = max / count;
  const last = Math.max(0, Math.ceil(value / each) - 1);
  // Ten hearts or fewer have room to be large.
  const [across, size] = count <= 10 ? [5, 19] : [10, 13];
  return (
    <div
      role="meter"
      aria-label={label}
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={max}
      className="grid shrink-0 gap-0.5"
      style={{ gridTemplateColumns: `repeat(${across}, ${size}px)` }}
    >
      {Array.from({ length: count }, (_, i) => {
        const full = Math.min(1, Math.max(0, value / each - i));
        return (
          <span key={i} className={`relative ${beat && i === last ? "beat" : ""}`}>
            <Pic name={name} size={size} className="absolute" style={{ filter: "brightness(0)", opacity: 0.55 }} />
            <Pic name={name} size={size} className="relative" style={{ opacity: full === 0 ? 0 : 0.35 + 0.65 * full }}>
              <i className="h-2.5 w-2.5 rounded-full border border-ground" style={{ background: plain }} />
            </Pic>
          </span>
        );
      })}
    </div>
  );
}

/** Sun on the left, moon on the right, and a hand that crosses over the day. Without a watch only the lit half says which it is. */
function Dial({ world, exact }: { world: World; exact: boolean }) {
  const m = world.minutes;
  const share = m === undefined ? undefined : world.day ? ((m - 270) / 900) * 0.5 : 0.5 + (((m - 1170 + 1440) % 1440) / 540) * 0.5;
  const eclipse = world.events.includes("eclipse");
  return (
    <div
      data-clip
      aria-hidden
      className="relative h-[42px] w-[78px] shrink-0 max-[459px]:hidden overflow-hidden rounded-t-full shadow-[0_0_0_2px_#0b0c1e,inset_0_0_0_3px_#d9a441]"
    >
      <div
        className="absolute inset-[3px] bottom-0 rounded-t-full"
        style={{ background: "linear-gradient(90deg, #ffbe5c, #f08a52 38%, #6a3f86 58%, #1b1d55)" }}
      />
      <Pic name={eclipse ? "Sun3" : "SunOrb"} size={22} className="absolute bottom-0.5 left-[8px]" style={{ opacity: world.day ? 1 : 0.4 }}>
        <i className="h-4 w-4 rounded-full bg-[#ffe680]" />
      </Pic>
      <Pic name="Moon_0" frames={8} frame={world.moon} size={25} className="absolute bottom-0 right-[7px]" style={{ opacity: world.day ? 0.4 : 1 }}>
        <i className="h-4 w-4 rounded-full bg-[#dfe6ff]" />
      </Pic>
      {exact && share !== undefined && (
        <i
          className="absolute bottom-0 left-[37px] h-[33px] w-1 origin-bottom rounded-full bg-white shadow-[0_0_0_1px_#0b0c1e]"
          style={{ transform: `rotate(${(share - 0.5) * 150}deg)` }}
        />
      )}
      <i className="absolute -bottom-2 left-[31px] h-4 w-4 rounded-full bg-[#f2c464] shadow-[0_0_0_2px_#0b0c1e]" />
    </div>
  );
}
