import type { ReactNode } from "react";
import { useArtState } from "../art/library.ts";

interface Props {
  quiet: boolean;
  /** Health and ammo are not found in this version of the game. */
  refused: boolean;
  armour: boolean;
  map?: string;
  log: string;
  /** What went wrong. */
  note?: string;
  /** Of the helper and the game, or empty. */
  versions: string;
}

const ART = { yes: "from your game", some: "some not found, ours instead", no: "not found, ours instead", "not yet": "not read yet" };

/** How far the reading got, so that one look says what is missing. */
export function SetupScreen({ quiet, refused, armour, map, log, note, versions }: Props) {
  const art = useArtState();
  return (
    <section className="min-h-0 flex-1 scroll overflow-y-auto px-5 py-3">
      <h1 className="glow text-[1.6rem] text-accent">Setup</h1>
      <dl className="lift mt-2 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-[1.1rem]">
        <Fact name="The game">{quiet ? "no news" : "talking"}</Fact>
        <Fact name="Health and ammo">{refused ? "not found in this version of the game" : quiet ? "none now" : "four times a second"}</Fact>
        {!refused && <Fact name="Suit power">{armour ? "there" : "not found in this version of the game"}</Fact>}
        <Fact name="Online play">No servers with anti-cheat, because the game is read. Turn the companion off to play there.</Fact>
        <Fact name="Map">{map ?? "not known yet"}</Fact>
        <Fact name="Pictures">{ART[art]}</Fact>
        <Fact name="Versions">{versions || "not known yet"}</Fact>
        <Fact name="Log file">{log}</Fact>
        {note && <Fact name="Note">{note}</Fact>}
      </dl>
    </section>
  );
}

const Fact = ({ name, children }: { name: string; children: ReactNode }) => (
  <>
    <dt className="text-muted">{name}</dt>
    <dd className="min-w-0 break-words">{children}</dd>
  </>
);
