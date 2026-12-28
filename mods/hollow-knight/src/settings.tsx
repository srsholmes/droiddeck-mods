import { createContext, useContext, useState, type ReactNode } from "react";

export interface Settings {
  /** The game's own rule: show the player only with Wayward Compass equipped. */
  compassOnly: boolean;
  /** Name the places of missing things and mark them on the map. */
  hints: boolean;
}
const KEY = "hollow-knight.settings";
const usual: Settings = { compassOnly: false, hints: false };

function load(): Settings {
  try {
    return { ...usual, ...(JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<Settings>) };
  } catch {
    return usual;
  }
}

const Context = createContext<[Settings, (change: Partial<Settings>) => void]>([usual, () => {}]);
export const useSettings = () => useContext(Context);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, set] = useState(load);
  const change = (part: Partial<Settings>) => {
    const next = { ...settings, ...part };
    set(next);
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      // Not kept for next time; it still works now.
    }
  };
  return <Context value={[settings, change]}>{children}</Context>;
}
