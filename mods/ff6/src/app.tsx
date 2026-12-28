import { useMemo, useState } from "react";
import { useLink, useTopic } from "./companion.ts";
import { useRoom, useTables } from "./game/hooks.ts";
import { pickTab, stillHolds, type Moment, type Tap } from "./logic/screen.ts";
import { BattleScreen } from "./screens/battle.tsx";
import { LinkScreen } from "./screens/link.tsx";
import { MagicScreen } from "./screens/magic.tsx";
import { MapScreen } from "./screens/map.tsx";
import { Menu } from "./ui/menu.tsx";

/** Picks the screen. Screens themselves live in src/screens, one file each. */
export function App() {
  const link = useLink();
  const hello = useTopic("hello");
  const place = useTopic("place");
  const party = useTopic("party")?.members ?? [];
  const items = useTopic("bag")?.items;
  const sent = useTopic("flags");
  const flags = sent?.treasure ? sent : undefined; // empty: not known any more
  const battle = useTopic("battle");
  const [tapped, setTapped] = useState<Tap>();

  const loaded = useTables();
  const tables = loaded === "failed" ? undefined : loaded;
  const bag = useMemo(() => new Map(items), [items]);
  const info = tables?.rooms.get(place?.map ?? 0);
  const room = useRoom(info, tables);

  const now: Moment = { fighting: battle?.on ?? false };
  const tap = stillHolds(now, tapped);
  if (tap !== tapped) setTapped(tap);

  if (link === "waiting" || link === "port_busy" || !hello || hello.stage < 4 || hello.brake || hello.stopped) return <LinkScreen link={link} hello={hello} />;

  const tab = pickTab(now, tap);
  const menu = <Menu tabs={now.fighting ? ["battle", "magic"] : ["map", "magic"]} active={tab} onPick={(t) => setTapped({ tab: t, at: now })} />;
  const player = place?.x !== undefined && place.y !== undefined ? { x: place.x, y: place.y } : undefined;

  return (
    <div className="relative h-full">
      {tab === "battle" && <BattleScreen enemies={battle?.enemies ?? []} party={party} bag={bag} scene={battle?.party} tables={tables} menu={menu} />}
      {tab === "magic" && <MagicScreen party={party} tables={tables} menu={menu} />}
      {tab === "map" && (
        <MapScreen info={info} room={loaded === "failed" || (tables && !info) ? "failed" : room} player={player} leader={party[0]} flags={flags} menu={menu} />
      )}
      {link === "stale" && <p className="absolute inset-x-0 top-0 bg-[#7c1d14] p-1 text-center text-[17px]">The game has stopped sending. This may be old.</p>}
    </div>
  );
}
