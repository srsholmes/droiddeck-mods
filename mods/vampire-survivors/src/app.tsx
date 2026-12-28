import { useOtherVersion } from "@mods/kit/react";
import { useMemo, useState } from "react";
import { useArtLoader } from "./art/use-art.ts";
import { useLink, useTopic } from "./companion.ts";
import { ahead } from "./logic/chests.ts";
import { choices } from "./logic/choices.ts";
import { gear } from "./logic/gear.ts";
import { gaveUp } from "./logic/steps.ts";
import { AheadScreen } from "./screens/ahead.tsx";
import { BuildScreen } from "./screens/build.tsx";
import { ChoicesScreen } from "./screens/choices.tsx";
import { UNKNOWN, WaitingScreen } from "./screens/waiting.tsx";
import { Stage, type Tab, Tabs } from "./parts/stage.tsx";

/** Which screen shows when: a level-up takes over, a run shows its build, anything else shows how far we are. */
export function App() {
  const link = useLink();
  const otherVersion = useOtherVersion();
  const hello = useTopic("hello");
  const run = useTopic("run");
  const build = useTopic("build");
  const offer = useTopic("offer");
  const anyPool = useTopic("pool");
  const pool = gaveUp(hello, "pool") ? undefined : anyPool; // the levels alone then say what is ready
  const list = useTopic("items");
  const chests = useTopic("chests");
  const [tab, setTab] = useState<Tab>("build");
  const [open, setOpen] = useState<Set<number>>(new Set());
  const [read, setRead] = useState(false);
  useArtLoader(hello?.stamp !== undefined);

  const items = useMemo(() => new Map(list?.list.map((i) => [i.id, i])), [list]);
  const g = useMemo(() => (build && items.size ? gear(items, build, pool) : undefined), [items, build, pool]);

  if ((link !== "connected" && link !== "stale") || otherVersion || !run || !build || hello?.brake)
    return (
      <Stage face>
        <WaitingScreen link={link} hello={hello} />
      </Stage>
    );

  const plan = run.on ? ahead(run, chests) : undefined;
  const reveal = (id: number) => setOpen((old) => new Set(old).add(id));

  if (run.on && offer?.open && offer.cards)
    return (
      <Stage link={link}>
        <ChoicesScreen list={g ? choices(g, offer.cards) : offer.cards.map((card) => ({ card, best: false }))} g={g} />
      </Stage>
    );

  const note = hello && !hello.game && !read && (
    <button type="button" onClick={() => setRead(true)} className="note min-h-touch shrink-0 px-2 text-left text-[15px] leading-tight">
      {UNKNOWN} <u>OK</u>
    </button>
  );
  return (
    <Stage link={link}>
      {tab === "build" ? (
        <BuildScreen run={run} build={build} g={g} ahead={plan} open={open} onOpen={reveal} note={note} />
      ) : (
        <AheadScreen run={run} ahead={plan} />
      )}
      <Tabs tab={tab} onChange={setTab} />
    </Stage>
  );
}
