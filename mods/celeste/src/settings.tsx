import { createContext, useContext, useState, type ReactNode } from "react";

export interface Settings {
  /** Also rooms you have not been in, and the names of sections ahead. */
  whole: boolean;
  /** The offer of a tip after many deaths in one room. */
  tips: boolean;
}
const KEY = "celeste.settings";
const usual: Settings = { whole: false, tips: true };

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
