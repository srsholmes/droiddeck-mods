import { metres, nearestLeft, type Group, type Player } from "@mods/gta-de";
import { nextReward } from "../data/rewards.ts";
import { foundOf } from "../logic/count.ts";
import { Backdrop, Parcel } from "../parts/drawings.tsx";

/** What is left to find. me: only when the player asked for the distance to the nearest package. hints: name the next reward. */
export function LeftScreen({ groups, me, hints }: { groups: Group[]; me?: Player; hints: boolean }) {
  const packages = foundOf(groups, "packages");
  const reward = packages && nextReward(packages.found);
  const nearest = me && !me.inside ? nearestLeft(groups, me, new Set(["packages"]), 1)[0] : undefined;
  return (
    <main className="absolute inset-0 text-white">
      <Backdrop name="T_UI_PauseMenu_bg_BC" at="50% 80%" />
      <div className="absolute inset-0 flex flex-col p-3">
        <h1 className="edged text-[31px] leading-none">Hidden packages</h1>
        <div className="mt-2 flex items-center justify-between">
          {packages ? (
            <p className="edged whitespace-nowrap text-[112px] leading-[0.95]">
              {packages.found}
              <span className="edged text-[38px]"> / {packages.total}</span>
            </p>
          ) : (
            <p className="edged text-[26px] leading-tight">Can't be read in this version of the game</p>
          )}
          <Parcel className={`-mr-1 shrink ${packages && packages.found > 99 ? "w-[110px] portrait:hidden" : "w-[178px] portrait:w-[110px]"}`} />
        </div>
        {packages && (
          <div className="mt-1 rounded-xl border-[3px] border-ink bg-ground px-3 py-2 text-ink">
            <p className="text-[21px] font-bold leading-tight">
              {!reward ? (
                "All of them. The city is yours."
              ) : hints ? (
                <>
                  <span className="text-[#c2207c]">{reward.toGo} more:</span> {reward.what}
                </>
              ) : (
                `${packages.total - packages.found} left to find`
              )}
            </p>
            {hints && reward && <p className="text-[17px] leading-tight text-muted">{reward.where}</p>}
            {nearest && (
              <p className="mt-1 border-t-2 border-ink/25 pt-1 text-[19px] font-bold leading-tight">
                The nearest is {nearest.metres < 20 ? "right here" : `${metres(nearest.metres)} away`}
              </p>
            )}
          </div>
        )}
        <div className="mt-auto flex gap-3">
          <Small name="Rampages" count={foundOf(groups, "rampages")} />
          <Small name="Stunt jumps" count={foundOf(groups, "jumps")} />
        </div>
      </div>
    </main>
  );
}

function Small({ name, count }: { name: string; count?: { found: number; total: number } }) {
  return (
    <section className="flex-1">
      <h2 className="edged text-[21px] leading-tight">{name}</h2>
      <p className="edged text-[42px] leading-none">
        {count ? count.found : "?"}
        {count && <span className="edged text-[24px]"> / {count.total}</span>}
      </p>
    </section>
  );
}
