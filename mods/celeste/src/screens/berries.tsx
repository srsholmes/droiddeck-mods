import { Pic } from "../parts/pics.tsx";
import { useTopic } from "../companion.ts";
import { count, mine, sections, totalKnown, type Berry } from "../logic/berries.ts";
import { HintsOff } from "../parts/hints-off.tsx";
import { Paper } from "../parts/paper.tsx";
import type { Chapter, Found } from "../protocol.ts";
import { Ribbon } from "../parts/ribbon.tsx";
import { useSettings } from "../settings.ts";
import { Shape, type ShapeName } from "../parts/shapes.tsx";

const HEARTS = ["a crystal heart", "the B-side heart", "the C-side heart"];

export function BerriesScreen({
  chapter,
  found,
  seen,
  onShow,
}: {
  chapter: Chapter;
  found: Found | undefined;
  seen: ReadonlySet<string>;
  onShow: (berry: Berry) => void;
}) {
  const { hints, whole } = useSettings();
  const journal = useTopic("journal");
  const list = sections(chapter, found, seen, whole);
  const total = count(chapter, found);
  const none = totalKnown(journal, chapter) && total.total === 0;
  const missing = found && total.found < total.total;
  return (
    <div className="flex h-full flex-col gap-1 p-2 pb-[62px]">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <Ribbon chapter={chapter} />
        </div>
        <div className="flex shrink-0 min-[460px]:gap-1">
          {chapter.hasCassette && (hints || found?.cassette) && <Prize name="collectables/cassette" shape="tape" got={found?.cassette} label="Cassette" />}
          {chapter.hasHeart && (hints || found?.heart) && (
            <Prize name={`collectables/heartgem/${chapter.side}/spin00`} shape="heart" got={found?.heart} label={HEARTS[chapter.side] ?? "Heart"} />
          )}
          {chapter.golden !== undefined && (hints || found?.berries.includes(chapter.golden)) && (
            <Prize name="collectables/goldberry" shape="berry" got={found?.berries.includes(chapter.golden)} label="Golden berry" />
          )}
        </div>
      </div>
      <Paper className="flex min-h-0 flex-1 flex-col px-5 pb-1.5 pt-2">
        {!hints && !none ? (
          <Mine list={found && mine(chapter, found, seen)} found={total.found} total={totalKnown(journal, chapter) ? total.total : undefined} />
        ) : list.length === 0 ? (
          <div className="grid flex-1 content-center justify-items-center gap-3 text-center">
            <Pic name={chapter.emblem} size={110} />
            <p className="max-w-[340px] text-[20px] text-paper-muted">No strawberries grow here. Enjoy the climb.</p>
          </div>
        ) : (
          <>
            <div className="list -mx-2 min-h-0 flex-1 px-2">
              {list.map((s, i) => (
                <section key={i} className="border-b-2 border-dotted border-paper-ink/20 py-1 last:border-0">
                  <h2 className="flex items-baseline justify-between font-display text-[19px]">
                    <span className={s.known ? "" : "text-paper-muted"}>{s.known ? s.name : "Further on"}</span>
                    <span className="text-[18px]">
                      {found ? s.found : "?"} of {s.berries.length}
                    </span>
                  </h2>
                  <ul className="-ml-1.5 flex flex-wrap">
                    {s.berries.map(({ berry, found: got }, n) => (
                      <li key={berry.id}>
                        {got ? (
                          <span role="img" aria-label={`Berry ${n + 1}: found`} className="grid h-[44px] w-[44px] place-items-center">
                            <Pic name="collectables/strawberry" size={40}>
                              <Shape name="berry" size={30} className="text-berry" />
                            </Pic>
                          </span>
                        ) : (
                          <button
                            type="button"
                            aria-label={`Berry ${n + 1}: missing. Show its room`}
                            onClick={() => onShow(berry)}
                            className="grid h-[44px] w-[44px] place-items-center text-paper-ink"
                          >
                            <Pic name="collectables/strawberry" size={40} className="ghost">
                              <Shape name="berry" size={30} line />
                            </Pic>
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
            <p className="pt-0.5 text-center text-[16px] text-paper-muted">
              {missing ? "Tap an empty one to see its room" : found ? "Every berry of this chapter is yours" : "Waiting for your save"}
            </p>
          </>
        )}
      </Paper>
    </div>
  );
}

/** Without hints: the berries you have, section by section, and no word about those you miss. */
function Mine({ list, found, total }: { list: ReturnType<typeof mine> | undefined; found: number; total: number | undefined }) {
  return (
    <>
      <div className="list -mx-2 min-h-0 flex-1 px-2">
        {list?.map((s, i) => (
          <section key={i} className="border-b-2 border-dotted border-paper-ink/20 py-1 last:border-0">
            <h2 className="flex items-baseline justify-between font-display text-[19px]">
              {s.name}
              <span className="text-[18px]">{s.berries.length}</span>
            </h2>
            <div className="-ml-1.5 flex flex-wrap">
              {s.berries.map((berry) => (
                <span key={berry.id} role="img" aria-label="Berry: found" className="grid h-[44px] w-[44px] place-items-center">
                  <Pic name="collectables/strawberry" size={40}>
                    <Shape name="berry" size={30} className="text-berry" />
                  </Pic>
                </span>
              ))}
            </div>
          </section>
        ))}
      </div>
      <div className="flex shrink-0 items-center justify-between gap-3">
        <p className="text-[17px]">{list ? `${found}${total === undefined ? "" : ` of ${total}`} found` : "Waiting for your save"}</p>
        <HintsOff />
      </div>
    </>
  );
}

function Prize({ name, shape, got, label }: { name: string; shape: ShapeName; got: boolean | undefined; label: string }) {
  return (
    <span
      role="img"
      aria-label={`${label}: ${got ? "found" : got === false ? "not found" : "unknown"}`}
      className="grid h-[50px] w-[42px] place-items-center min-[460px]:w-[52px]"
    >
      {got ? (
        <Pic name={name} size={46} className="drop-shadow-[0_3px_4px_rgb(0_0_0/0.55)]">
          <Shape name={shape} size={32} className="text-accent" />
        </Pic>
      ) : (
        <Pic name={name} size={46} className="ghost-dark">
          <Shape name={shape} size={32} line />
        </Pic>
      )}
    </span>
  );
}
