/** Which tab is open. A battle opens Battle by itself; a tapped tab holds until the next battle starts. */
export type Tab = "battle" | "party" | "setup";
export interface View {
  tab: Tab;
  fighting: boolean;
}
export type ViewEvent = { type: "game"; fighting: boolean } | { type: "tap"; tab: Tab };

export const firstView: View = { tab: "party", fighting: false };

export function nextView(view: View, event: ViewEvent): View {
  if (event.type === "tap") return { ...view, tab: event.tab };
  if (event.fighting === view.fighting) return view;
  /* a battle that ends takes only the battle page away, not one that was tapped open */
  const tab = event.fighting ? "battle" : view.tab === "battle" ? "party" : view.tab;
  return { tab, fighting: event.fighting };
}
