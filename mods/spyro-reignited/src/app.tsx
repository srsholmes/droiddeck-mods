import { SilenceNote, UNSUPPORTED, useLinkWords } from "@mods/ui";
import { useState } from "react";
import { useLink, useTopic } from "./companion.ts";
import { gameOf } from "./logic/found.ts";
import { GAME, LOG, pageOf, WORDS } from "./logic/view.ts";
import { Message, Sill, type Tab } from "./parts/frame.tsx";
import { GuidebookScreen } from "./screens/guidebook.tsx";
import { LevelScreen } from "./screens/level.tsx";
import { MenuScreen } from "./screens/menu.tsx";
import { SetupScreen } from "./screens/setup.tsx";
import { change, useSettings } from "./settings.ts";

/** Which screen shows when: the level or the guidebook while a save is played, words for everything else. */
export function App() {
  const link = useLink();
  const words = useLinkWords(link, GAME, { log: LOG });
  const [hello, steps, status, place] = [useTopic("hello"), useTopic("steps"), useTopic("status"), useTopic("place")];
  const [levels, here, save] = [useTopic("levels"), useTopic("here"), useTopic("save")];
  const { hints, todo } = useSettings();
  const [tab, setTab] = useState<Tab>("level");
  const linked = link === "connected" || link === "stale";
  const page = pageOf({ status, steps, place, levels, save });
  const id = linked && place?.active ? place.id : undefined;

  const screen = () => {
    if (tab === "setup")
      return (
        <SetupScreen
          link={link}
          hello={linked ? hello : undefined}
          steps={linked ? steps : undefined}
          status={linked ? status : undefined}
          save={linked && id !== undefined ? save : undefined}
          hints={hints}
          onHints={(on) => change({ hints: on })}
        />
      );
    if (words && words.kind !== "quiet") return <Message title={words.title} text={words.text} />;
    if (page === "menu") return <MenuScreen />;
    if (page === "unsupported") return <Message {...UNSUPPORTED} />;
    if (page !== "level" || id === undefined || !levels) return <Message {...WORDS[page === "level" ? "reading" : page]} />;
    if (tab === "book" && levels.partial) return <Message {...WORDS.reading} />;
    if (tab === "book")
      return (
        <GuidebookScreen
          key={gameOf(id)}
          here={id}
          levels={levels}
          skillPoints={save?.skillPoints}
          hints={hints}
          todo={todo}
          onTodo={(on) => change({ todo: on })}
        />
      );
    return (
      <LevelScreen
        id={id}
        found={levels.list.find((l) => l.id === id)}
        here={here?.id === id ? here : undefined}
        lives={save?.lives}
        loading={status?.stage === "loading"}
      />
    );
  };
  const quiet = link === "stale" && tab !== "setup";
  return (
    <div data-game={id === undefined ? 1 : gameOf(id)} className="sky relative flex h-full flex-col">
      <div className={`min-h-0 flex-1 ${quiet ? "opacity-40" : ""}`}>{screen()}</div>
      {quiet && (
        <div className="pointer-events-none absolute inset-0 z-20 grid place-items-center">
          <SilenceNote link={link} className="slab px-9 py-4 text-[26px] text-cream" />
        </div>
      )}
      <Sill tab={tab} onTab={setTab} />
    </div>
  );
}
