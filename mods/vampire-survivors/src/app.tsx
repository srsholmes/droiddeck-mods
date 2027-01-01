import { useOtherVersion } from "@mods/kit/react";
import { useMemo, useState } from "react";
import { useArtLoader } from "./art/use-art.ts";
import { useLink, useTopic } from "./companion.ts";
import { ahead } from "./logic/chests.ts";
import { choices } from "./logic/choices.ts";
import { gear, type Ready, ready } from "./logic/gear.ts";
import { gaveUp } from "./logic/steps.ts";
import { AheadScreen } from "./screens/ahead.tsx";
import { BuildScreen } from "./screens/build.tsx";
import { ChoicesScreen } from "./screens/choices.tsx";
import { HeldScreen } from "./screens/held.tsx";
import { UNKNOWN, WaitingScreen } from "./screens/waiting.tsx";
import { Stage, type Tab, Tabs } from "./parts/stage.tsx";
import { useSettings } from "./settings.ts";

/**
 * Which screen shows when: a level-up takes over, a run shows its build, anything else shows how far we are.
 * Without hints the build is only what is held, the cards only what they are, and there is no Ahead.
 */
export function App() {
  const link = useLink();
  const otherVersion = useOtherVersion();
  const hello = useTopic("hello");
  const run = useTopic("run");
  const build = useTopic("build");
  const offer = useTopic("offer");
  const anyPool = useTopic("pool");
  const readPool = gaveUp(hello, "pool") ? undefined : anyPool; // the levels alone then say what is ready
  const list = useTopic("items");
  const chests = useTopic("chests");
  const [tab, setTab] = useState<Tab>("build");
  const [open, setOpen] = useState<Set<number>>(new Set());
  const [read, setRead] = useState(false);
  const { hints } = useSettings();
  const shown = !hints && tab === "ahead" ? "build" : tab; // hints went off elsewhere: Ahead is gone
  useArtLoader(hello?.stamp !== undefined);

  const [last, setLast] = useState<Ready>();
  let now = last;
  // Set while rendering, so that what is in a chest is never off the list for a moment.
  if (build && (last?.build !== build || last.pool !== readPool)) setLast((now = ready(last, build, readPool)));
  const primed = now?.primed;
  const pool = useMemo(() => readPool && { ...readPool, primed }, [readPool, primed]);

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
        <ChoicesScreen list={g ? choices(g, offer.cards, hints) : offer.cards.map((card) => ({ card, best: false }))} g={g} />
      </Stage>
    );

  const note = hello && !hello.game && !read && (
    <button type="button" onClick={() => setRead(true)} className="note min-h-touch shrink-0 px-2 text-left text-[15px] leading-tight">
      {UNKNOWN} <u>OK</u>
    </button>
  );
  return (
    <Stage link={link}>
      {shown === "setup" ? (
        <WaitingScreen link={link} hello={hello} setup />
      ) : !hints ? (
        <HeldScreen run={run} build={build} items={items} note={note} />
      ) : shown === "build" ? (
        <BuildScreen run={run} build={build} g={g} ahead={plan} open={open} onOpen={reveal} note={note} />
      ) : (
        <AheadScreen run={run} ahead={plan} />
      )}
      <Tabs tabs={hints ? ["build", "ahead", "setup"] : ["build", "setup"]} tab={shown} onChange={setTab} />
    </Stage>
  );
}
