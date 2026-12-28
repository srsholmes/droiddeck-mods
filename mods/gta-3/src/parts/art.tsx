import type { Files } from "@mods/gta-de";
import { AssetsProvider, useAssets } from "@mods/gta-de/react";
import { createContext, type ReactNode, useContext, useMemo } from "react";
import { lamps, type Tile, tiles } from "../logic/night.ts";

export interface City {
  tiles: Tile[];
  lamps: [number, number][];
}
const Context = createContext<City | undefined>(undefined);
/** The city sorted for painting; undefined until the map from the player's own game is there, and maybe for good. */
export const useCity = () => useContext(Context);

/** "Bank" is the game's own lettering, see main.css. */
const FONTS = { Bank: "BankGothicMdBT.ufont" };

/** The map, pictures and font that the helper took out of the player's own game. Everything works without them. */
export const ArtProvider = ({ files, children }: { files: Files | undefined; children: ReactNode }) => (
  <AssetsProvider folder="GTA3DS" files={files} fonts={FONTS}>
    <CityProvider>{children}</CityProvider>
  </AssetsProvider>
);

function CityProvider({ children }: { children: ReactNode }) {
  const { map } = useAssets();
  const city = useMemo(() => {
    const t = map ? tiles(map) : [];
    return t.length ? { tiles: t, lamps: lamps(t, 72) } : undefined;
  }, [map]);
  return <Context value={city}>{children}</Context>;
}
