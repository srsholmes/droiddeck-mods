import { useState } from "react";

/** A switch the page remembers, off until the player turns it on. */
export function useSwitch(key: string): [boolean, (on: boolean) => void] {
  const [on, set] = useState(() => {
    try {
      return localStorage.getItem(key) === "on";
    } catch {
      return false;
    }
  });
  return [
    on,
    (next) => {
      set(next);
      try {
        localStorage.setItem(key, next ? "on" : "off");
      } catch {
        // it then lasts until the page is closed
      }
    },
  ];
}
