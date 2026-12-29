import { useOtherVersion } from "@mods/kit/react";
import { SilenceNote } from "@mods/ui";
import { useMemo, useState } from "react";
import { useLink, useTopic } from "./companion.ts";
import { useRoom, useTables } from "./art/hooks.ts";
import { pickTab, stillHolds, type Moment, type Tap } from "./logic/screen.ts";
import { BattleScreen } from "./screens/battle.tsx";
import { LinkScreen } from "./screens/link.tsx";
import { MagicScreen } from "./screens/magic.tsx";
import { MapScreen } from "./screens/map.tsx";
import { Menu, SetupButton } from "./parts/menu.tsx";
import { SetupScreen } from "./screens/setup.tsx";
import { useSettings } from "./settings.ts";

/** Picks the screen. Screens themselves live in src/screens, one file each. */
export function App() {
  const link = useLink();
  const otherVersion = useOtherVersion();
  const hello = useTopic("hello");
  const place = useTopic("place");
  const party = useTopic("party")?.members ?? [];
  const items = useTopic("bag")?.items;
  const sent = useTopic("flags");
  const flags = sent?.treasure ? sent : undefined; // empty: not known any more
  const battle = useTopic("battle");
  const { hints } = useSettings();
  const [tapped, setTapped] = useState<Tap>();

  const loaded = useTables();
  const tables = loaded === "failed" ? undefined : loaded;
  const bag = useMemo(() => new Map(items), [items]);
  const info = tables?.rooms.get(place?.map ?? 0);
  const room = useRoom(info, tables);

  const now: Moment = { fighting: battle?.on ?? false };
  const tap = stillHolds(now, tapped);
  if (tap !== tapped) setTapped(tap);

  if (link === "waiting" || link === "port_busy" || otherVersion || !hello || hello.stage < 4 || hello.brake || hello.stopped)
    return <LinkScreen link={link} hello={hello} />;

  const tab = pickTab(now, tap);
  const menu = <Menu tabs={now.fighting ? ["battle", "magic"] : ["map", "magic"]} active={tab} onPick={(t) => setTapped({ tab: t, at: now })} />;
  const setup = <SetupButton onClick={() => setTapped({ tab: "setup", at: now })} />;
  const player = place?.x !== undefined && place.y !== undefined ? { x: place.x, y: place.y } : undefined;

  return (
    <div className="relative h-full bg-ground">
      <div className={`h-full ${link === "stale" ? "opacity-40" : ""}`}>
        {tab === "battle" && (
          <BattleScreen enemies={battle?.enemies ?? []} party={party} bag={bag} scene={battle?.party} tables={tables} hints={hints} setup={setup} menu={menu} />
        )}
        {tab === "setup" && <SetupScreen hints={hints} mod={hello.mod} off={hello.off} menu={menu} />}
        {tab === "magic" && <MagicScreen party={party} tables={tables} hints={hints} menu={menu} />}
        {tab === "map" && (
          <MapScreen
            info={info}
            room={loaded === "failed" || (tables && !info) ? "failed" : room}
            player={player}
            party={party}
            flags={flags}
            hints={hints}
            setup={setup}
            menu={menu}
          />
        )}
      </div>
      <SilenceNote link={link} className="window absolute left-1/2 top-1/2 z-20 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap px-5 py-3 text-[26px]" />
    </div>
  );
}
