import { Picture } from "@mods/gta-de/react";
import { type Group, left } from "@mods/gta-de";
import type { LinkState } from "@mods/kit";
import { NightSky } from "../parts/night-sky.tsx";
import { Quiet } from "../parts/quiet.tsx";

const ROWS = [
  { kind: "packages", name: "Hidden packages", picture: "T_GTA3_LibertyCitySecrets_BC", from: "#d8200f", to: "#8f0b04" },
  { kind: "rampages", name: "Rampages", picture: "T_GTA3_BloodStreets_BC", from: "#c98610", to: "#7a4f03" },
  { kind: "jumps", name: "Stunt jumps", picture: "T_GTA3_WheelsUp_BC", from: "#4f8a78", to: "#2f5548" },
];

/** What is left in the city. Only numbers: where they are is a spoiler, see Setup. */
export function LeftScreen({ groups, link }: { groups?: Group[]; link: LinkState }) {
  return (
    <div className="relative flex min-h-0 flex-1 flex-col gap-2 overflow-hidden px-2 pb-2 pt-3" data-clip>
      <NightSky />
      <Picture name="T_UI_PauseMenu_bg_BC" fit="cover" className="absolute inset-0 h-full w-full" />
      <div className="absolute inset-0 bg-gradient-to-b from-transparent to-ground/80" />
      <Quiet link={link} />
      {ROWS.map((r) => (
        <Row key={r.kind} {...r} counted={!!groups} group={groups?.find((g) => g.kind === r.kind)} />
      ))}
    </div>
  );
}

/** counted: the game was looked through. A group it still lacks can't be read in this version. */
function Row({ name, picture, from, to, counted, group }: (typeof ROWS)[number] & { counted: boolean; group?: Group }) {
  const rest = group && left(group);
  const found = group?.found ?? (group && rest !== undefined ? group.total - rest : undefined);
  const done = rest === 0;
  return (
    <section className="relative min-h-0 flex-1">
      <div className="absolute inset-0 translate-x-1 translate-y-1.5 bg-black/60 [clip-path:polygon(0_9%,100%_0,98.5%_96%,1%_100%)]" />
      <div
        className="absolute inset-0 [clip-path:polygon(0_9%,100%_0,98.5%_96%,1%_100%)]"
        style={{ background: `linear-gradient(90deg, ${from}, ${to} 75%)` }}
      />
      <div className="relative flex h-full items-center gap-4 pl-3 pr-5 portrait:gap-3 portrait:pr-4">
        <Picture name={picture} className="h-[84%] max-h-28 portrait:max-h-20 w-auto shrink-0 border-[3px] border-ground" />
        <div className="min-w-0 flex-1">
          <h2 className="inked whitespace-nowrap text-[22px] portrait:text-lg leading-7">{name}</h2>
          {group && found !== undefined ? (
            <>
              <div className="my-1.5 h-4 max-w-56 -skew-x-12 bg-ground p-[3px]">
                <div className="h-full bg-ink" style={{ width: `${(100 * Math.min(found, group.total)) / group.total}%` }} />
              </div>
              <p className="inked-s whitespace-nowrap text-base leading-5">
                {found} of {group.total} found
              </p>
            </>
          ) : (
            <p className="inked-s text-base">{counted ? "Can't be read: see Setup" : "Not counted yet"}</p>
          )}
        </div>
        {rest !== undefined && (
          <div className="shrink-0 text-right">
            <p className={`inked leading-none ${done ? "text-3xl" : "text-[54px] portrait:text-[40px]"}`}>{done ? "All" : rest}</p>
            <p className="inked-s text-lg leading-6">{done ? "found" : "left"}</p>
          </div>
        )}
      </div>
    </section>
  );
}
