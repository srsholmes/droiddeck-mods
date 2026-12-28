import type { TabKey } from "../parts.tsx";

/** In the preview a fixture's name opens a screen: "hunt-places" is the Hunt tab with the places on. DroidDeck never sets it. */
export function preview(search: string): { tab?: TabKey; places?: boolean } {
  const [tab, how] = (new URLSearchParams(search).get("fixture") ?? "").split("-");
  return { tab: tab === "status" || tab === "hunt" || tab === "setup" ? tab : undefined, places: how === "places" || undefined };
}
