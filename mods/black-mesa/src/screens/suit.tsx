import type { TopicData } from "@mods/kit";
import { AMMO_INFO } from "../data/ammo.ts";
import { weaponInHand } from "../logic/weapon.ts";
import { Count } from "../parts/count.tsx";
import { AmmoIcon, SuitFigure, WeaponPicture } from "../parts/drawing.tsx";
import { AMMO, type Ammo, type protocol } from "../protocol.ts";

/** Below this the game's own number turns red: "warnIfLessThan" of CHudHealth in its hudlayout.res. */
export const LOW_HEALTH = 25;

interface Props {
  vitals: TopicData<typeof protocol, "vitals">;
  ammo: TopicData<typeof protocol, "ammo">;
  /** The chapter, or what is known instead. */
  place: string;
}

/** What is in hand first, then health, then all other ammo. Only kinds you carry are there. */
export function SuitScreen({ vitals, ammo, place }: Props) {
  const { type, altType, stock } = ammo;
  const others = AMMO.filter((a) => a !== type && a !== altType && (stock[a] ?? 0) > 0);
  return (
    <div className="flex min-h-0 flex-1 flex-col px-4 pt-2">
      <h1 className="lift shrink-0 truncate text-[1.15rem]">{place}</h1>
      <section className="flex min-h-0 flex-1 items-stretch gap-3 pb-2 pt-1 portrait:flex-col portrait:gap-2">
        <InHand ammo={ammo} />
        <Health {...vitals} />
      </section>
      {others.length > 0 && <Others kinds={others} stock={stock} />}
    </div>
  );
}

function InHand({ ammo }: { ammo: Props["ammo"] }) {
  const { clip, type, unnamed, altType, stock } = ammo;
  const weapon = weaponInHand(ammo);
  const reserve = type && stock[type];
  const alt = altType && stock[altType];
  const first = clip ?? reserve;
  const empty = first === 0;
  return (
    <div className="flex min-w-0 flex-1 flex-col justify-center gap-3">
      {weapon && <WeaponPicture weapon={weapon} cold={empty} className="h-[4.8rem] w-full max-w-[17rem] shrink-0" />}
      {first === undefined ? (
        <p className="lift text-[1.25rem]">
          {ammo.noAmmo ? "Needs no ammo" : weapon ? "Not counted" : unnamed ? "No count for this weapon" : "Nothing in hand"}
        </p>
      ) : (
        <div className="flex items-end gap-4">
          <Count value={first} digits={clip === undefined ? 1 : 2} red={empty} className="text-[6.2rem] portrait:text-[5.2rem]" />
          <div className="lift flex flex-col gap-1.5 pb-1">
            {clip !== undefined && reserve !== undefined && <Left value={reserve} name="left" />}
            {clip === undefined && type && (
              <span className="text-[1.15rem]">{weapon?.name === AMMO_INFO[type].name ? "to throw" : AMMO_INFO[type].name.toLowerCase()}</span>
            )}
            {alt !== undefined && <Left value={alt} name={alt === 1 ? "grenade" : "grenades"} />}
          </div>
        </div>
      )}
    </div>
  );
}

const Left = ({ value, name }: { value: number; name: string }) => (
  <p className="flex items-baseline gap-2 whitespace-nowrap">
    <Count value={value} red={value === 0} className="text-[2.3rem]" />
    <span className="text-[1.1rem]">{name}</span>
  </p>
);

function Health({ health, armour, hev }: Props["vitals"]) {
  const low = health < LOW_HEALTH;
  return (
    <div className="well flex w-[14.6rem] shrink-0 items-center justify-end gap-3 px-3 py-2 portrait:h-[9.5rem] portrait:w-full portrait:justify-center portrait:gap-10">
      <div className="lift flex flex-col items-end gap-3 text-right portrait:flex-row portrait:items-center portrait:gap-8">
        <p>
          <Count value={health} red={low} className="block text-[3.6rem]" />
          <span className="text-[1.05rem]">Health</span>
        </p>
        {hev === false ? (
          <p className="text-[1.05rem] text-muted">No suit yet</p>
        ) : (
          armour !== undefined && (
            <p>
              <Count value={armour} red={armour === 0} className="block text-[2.3rem]" />
              <span className="whitespace-nowrap text-[1.05rem]">Suit power</span>
            </p>
          )
        )}
      </div>
      <SuitFigure health={hev === false ? 0 : health} low={low} className="aspect-[112/214] h-full max-h-[11.8rem] shrink-0" />
    </div>
  );
}

/** Up to six stand in one row with how full they are; more take two rows. */
function Others({ kinds, stock }: { kinds: Ammo[]; stock: Props["ammo"]["stock"] }) {
  const roomy = kinds.length <= 6;
  return (
    <ul className={`grid shrink-0 grid-cols-6 pb-2 portrait:grid-cols-4 ${roomy ? "" : "gap-y-1"}`}>
      {kinds.map((kind) => {
        const { name, max } = AMMO_INFO[kind];
        const have = stock[kind]!;
        return (
          <li key={kind} aria-label={name} className={`flex items-center ${roomy ? "flex-col gap-1" : "gap-1"}`}>
            <AmmoIcon ammo={kind} className={roomy ? "h-9 w-11" : "h-7 w-7"} />
            <Count value={have} className={roomy ? "text-[1.8rem]" : "text-[1.55rem]"} />
            {roomy && (
              <span className="mt-0.5 h-1 w-14 overflow-hidden rounded-full bg-[#ffbe50]/20" data-clip>
                <span className="block h-full bg-accent" style={{ width: `${Math.min(100, (have / max) * 100)}%` }} />
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
