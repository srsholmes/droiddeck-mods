import type { TopicData } from "@mods/kit";
import { AMMO_INFO } from "../data/ammo.ts";
import { advice, isLow } from "../logic/advice.ts";
import { Digits, Glyph } from "../parts/glyph.tsx";
import { AMMO, type Ammo, type protocol } from "../protocol.ts";

type Vitals = TopicData<typeof protocol, "vitals">;
type AmmoState = TopicData<typeof protocol, "ammo">;

/** The game's own HUD turns red below 20. */
export const LOW_HEALTH = 20;

/**
 * seen: ammo you have carried before. The rest does not give away guns to come: without hints it is left out, with them it is a blank.
 * The tip is a hint too.
 */
export function SuitScreen({ hints, vitals, ammo, seen }: { hints: boolean; vitals: Vitals; ammo: AmmoState; seen: ReadonlySet<string> }) {
  const gun = ammo.type && AMMO_INFO[ammo.type].weapon;
  const reserve = ammo.type && ammo.stock[ammo.type];
  const alt = ammo.altType && seen.has(ammo.altType) ? ammo.altType : undefined;
  const tip = hints ? advice(ammo) : null;
  const low = ammo.type !== undefined && isLow(ammo.type, ammo.clip, reserve);
  return (
    <>
      <section className="relative flex min-h-0 flex-1 items-center justify-center" data-clip>
        <h1 className="lift absolute left-2 top-0 text-[1.5rem] font-light">{gun?.name ?? "No gun in hand"}</h1>
        {gun && <Glyph letter={gun.glyph} className={`mt-4 leading-[0.7] text-[min(10.2rem,36vh,40vw)] ${low ? "red glow" : "glow text-accent"}`} />}
      </section>

      <section className="flex shrink-0 gap-2">
        <Panel>
          <Value label={vitals.suit === false ? "Health, no suit" : "Health"} value={vitals.health} big red={vitals.health < LOW_HEALTH} />
        </Panel>
        {ammo.type && (
          <Panel wide>
            {ammo.clip !== undefined && <Value label="In the gun" value={ammo.clip} big red={ammo.clip === 0} />}
            {reserve !== undefined && (
              <Value label={ammo.clip === undefined ? "Left" : "Reserve"} value={reserve} big={ammo.clip === undefined} red={reserve === 0} />
            )}
            {alt && ammo.stock[alt] !== undefined && (
              <Value label={AMMO_INFO[alt].name.replace("SMG g", "G")} value={ammo.stock[alt]} red={ammo.stock[alt] === 0} />
            )}
          </Panel>
        )}
      </section>

      {seen.size > 0 && (
        <ul className="glass grid shrink-0 grid-cols-5 gap-x-3 gap-y-1.5 px-3 py-2 portrait:grid-cols-4">
          {AMMO.filter((a) => hints || (seen.has(a) && ammo.stock[a] !== undefined)).map((a) => (
            <Slot key={a} ammo={a} count={ammo.stock[a]} known={seen.has(a)} held={a === ammo.type} />
          ))}
        </ul>
      )}

      {tip && (
        <p className="lift shrink-0 text-center text-[1.05rem]">
          <span className="text-accent">Tip </span>
          {tip}
        </p>
      )}
    </>
  );
}

const Panel = ({ wide, children }: { wide?: boolean; children: React.ReactNode }) => (
  <div
    className={`glass flex min-w-0 items-end gap-5 px-3 portrait:gap-2.5 portrait:px-2.5 pb-1.5 pt-2 ${wide ? "flex-1 justify-between" : "min-w-[8.2rem] portrait:min-w-[6.4rem]"}`}
  >
    {children}
  </div>
);

function Value({ label, value, big, red }: { label: string; value: number; big?: boolean; red?: boolean }) {
  return (
    <div>
      <Digits value={value} className={`block ${big ? "text-[3.2rem]" : "text-[2.1rem]"} ${red ? "red glow" : "glow text-accent"}`} />
      <span className="block whitespace-nowrap text-[0.95rem] text-ink">{label}</span>
    </div>
  );
}

function Slot({ ammo, count, known, held }: { ammo: Ammo; count: number | undefined; known: boolean; held: boolean }) {
  if (!known || count === undefined) return <li aria-hidden className="my-auto h-[3px] rounded-full bg-ink/10" />;
  const info = AMMO_INFO[ammo];
  const red = count === 0;
  return (
    <li className={red ? "text-danger" : ""}>
      <div className="flex h-[1.7rem] items-center justify-between gap-1">
        <Glyph letter={info.glyph} className={`text-[1.9rem] ${red ? "opacity-60" : held ? "glow text-accent" : "text-accent/80"}`} />
        <span className="whitespace-nowrap">
          <Digits value={count} className={`text-[1.35rem] ${red ? "" : "text-accent"}`} />
        </span>
      </div>
      <div className="my-0.5 h-[3px] rounded-full bg-ink/20">
        <div className={`h-full rounded-full ${red ? "bg-danger" : "bg-accent"}`} style={{ width: `${Math.min(100, (count / info.max) * 100)}%` }} />
      </div>
      <div className="flex justify-between gap-1 whitespace-nowrap text-[0.94rem] leading-tight text-muted">
        <span className={held ? "text-ink" : ""}>{info.name.replace("SMG grenades", "SMG gren.")}</span>
      </div>
    </li>
  );
}
