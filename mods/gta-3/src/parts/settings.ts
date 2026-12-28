import { useCallback, useState } from "react";

/** A switch that is remembered. Storage can be missing; then it lasts until the page closes. */
export function useSwitch(name: string): [boolean, () => void] {
  const [on, setOn] = useState(() => {
    try {
      return localStorage.getItem(name) === "on";
    } catch {
      return false;
    }
  });
  const flip = useCallback(
    () =>
      setOn((was) => {
        try {
          localStorage.setItem(name, was ? "off" : "on");
        } catch {
          /* not kept */
        }
        return !was;
      }),
    [name],
  );
  return [on, flip];
}
