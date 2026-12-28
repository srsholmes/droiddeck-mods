import { createContext, useContext, useState, type ReactNode } from "react";

export interface Settings {
  /** Bosses and people the player has not met. */
  ahead: boolean;
  /** The time without owning a watch. Never possible on a server: the mod does not send it there. */
  clock: boolean;
}
const KEY = "terraria.settings";
const usual: Settings = { ahead: false, clock: false };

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
