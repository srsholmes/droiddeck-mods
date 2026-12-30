/** Which tab is open. The game chooses; a tapped tab holds until the next battle or area. */
export type Tab = "battle" | "map" | "boost" | "setup" | "settings";

export interface View {
  auto: "battle" | "map";
  /** The tab tapped by hand, while it holds. */
  held?: Tab;
  room?: number;
  fighting: boolean;
}
export type ViewEvent = { type: "game"; fighting: boolean; room?: number } | { type: "won" } | { type: "tap"; tab: Tab };

export const firstView: View = { auto: "map", fighting: false };
/** How long the battle stays after the last blow. */
export const AFTER_BATTLE_MS = 2000;

export function nextView(view: View, event: ViewEvent): View {
  if (event.type === "tap") {
    const { held: _, ...rest } = view;
    return event.tab === view.auto ? rest : { ...rest, held: event.tab };
  }
  if (event.type === "won") return view.fighting ? view : { ...view, auto: "map" };
  const { fighting, room = view.room } = event;
  if (fighting === view.fighting && room === view.room) return view;
  const { held, ...rest } = view;
  const started = fighting && !view.fighting;
  const moved = room !== view.room && view.room !== undefined;
  return { ...rest, ...(held && !started && !moved && { held }), auto: started ? "battle" : view.auto, fighting, ...(room !== undefined && { room }) };
}

/**
 * "unreadable": a battle is on, but nothing true can be said about it.
 * The scene decides: after a game over the last battle message stays behind until the next save is loaded.
 */
export function battleState(at: string | undefined, active: boolean, step: string | undefined): "none" | "live" | "unreadable" {
  if (at !== "battle") return "none";
  if (step === "failed") return "unreadable";
  return active ? "live" : "none";
}

export const openTab = (view: View): Tab => view.held ?? view.auto;
