/** Which tab is open. A fight opens Battle; when it is over the tab from before comes back, unless one was tapped. */
export type Tab = "battle" | "journey" | "party" | "setup";
export interface View {
  tab: Tab;
  /** Where to go back to after the fight. */
  before?: Tab;
  fighting: boolean;
}
export type ViewEvent = { type: "fight"; on: boolean } | { type: "after" } | { type: "tap"; tab: Tab };

export const firstView: View = { tab: "journey", fighting: false };
/** How long Battle stays after the last blow. */
export const AFTER_BATTLE_MS = 4000;

export function nextView(view: View, event: ViewEvent): View {
  if (event.type === "tap") return { tab: event.tab, fighting: view.fighting };
  if (event.type === "after") return view.fighting || !view.before ? view : { tab: view.before, fighting: false };
  if (event.on === view.fighting) return view;
  if (!event.on) return { ...view, fighting: false };
  return { tab: "battle", fighting: true, before: view.before ?? (view.tab === "battle" ? "journey" : view.tab) };
}
