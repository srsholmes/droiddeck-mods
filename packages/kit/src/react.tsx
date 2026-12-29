import { Component, createContext, useContext, useEffect, useSyncExternalStore, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import type { CommandArgs, CommandName, Protocol, TopicData, TopicName } from "./protocol.ts";
import { createStore, type CompanionStore, type LinkState } from "./store.ts";

export { createPlaces, type Choices, type Place, type Places } from "./places.ts";
export { createSettings } from "./settings.ts";

/** How often `useTellGame` repeats itself. The game side forgets a choice that it has not heard for three times as long. */
export const TELL_MS = 5000;

/** One page has one store, so shared parts can reach it without knowing the mod's protocol. */
const Context = createContext<CompanionStore<any> | null>(null);

/** True while the game side speaks another version of the protocol than this page. False outside mount(). */
export function useOtherVersion(): boolean {
  const store = useContext(Context);
  return useSyncExternalStore(store?.subscribe ?? nothing, () => store?.getSnapshot().otherVersion ?? false);
}
const nothing = () => () => {};

/**
 * Typed hooks for one protocol. Call once, in src/companion.ts:
 *   export const { mount, useTopic, useLink, useCommand } = createCompanion(protocol);
 */
export function createCompanion<P extends Protocol>(protocol: P) {
  const useStore = (): CompanionStore<P> => {
    const store = useContext(Context);
    if (!store) throw new Error("Render through mount()");
    return store;
  };

  return {
    /** Latest state of a topic, or undefined before the first message. Re-renders only when that topic changes. */
    useTopic<K extends TopicName<P>>(name: K): TopicData<P, K> | undefined {
      const store = useStore();
      return useSyncExternalStore(store.subscribe, () => store.getSnapshot().topics[name]);
    },
    useLink(): LinkState {
      const store = useStore();
      return useSyncExternalStore(store.subscribe, () => store.getSnapshot().link);
    },
    /** The newest message that did not match the protocol, for a status screen. */
    useLastError(): string | undefined {
      const store = useStore();
      return useSyncExternalStore(store.subscribe, () => store.getSnapshot().lastError);
    },
    useCommand(): <K extends CommandName<P>>(name: K, args: CommandArgs<P, K>) => boolean {
      return useStore().send;
    },
    /**
     * Keeps the game side told of a choice that lives on the page, such as what to hide: at once, after every change,
     * for every new game or link, and again every TELL_MS. So the game side can undo it when the page is gone.
     */
    useTellGame<K extends CommandName<P>>(name: K, args: CommandArgs<P, K>): void {
      const store = useStore();
      const link = useSyncExternalStore(store.subscribe, () => store.getSnapshot().link);
      const session = useSyncExternalStore(store.subscribe, () => store.getSnapshot().session);
      const text = JSON.stringify(args);
      const linked = link === "connected" || link === "stale";
      useEffect(() => {
        if (!linked) return;
        const tell = () => void store.send(name, JSON.parse(text) as CommandArgs<P, K>);
        tell();
        const timer = setInterval(tell, TELL_MS);
        return () => clearInterval(timer);
      }, [store, name, text, linked, session]);
    },
    /** URL of a file in the game's folder; needs the "game-files:read" permission. */
    useGameFile(path: string): string {
      return useStore().bridge.gameFileUrl(path);
    },
    mount(app: ReactNode) {
      const el = document.getElementById("app");
      if (!el) throw new Error('index.html needs <div id="app">');
      createRoot(el).render(
        <Boundary>
          <Context value={createStore(protocol, window.droiddeck)}>{app}</Context>
        </Boundary>,
      );
    },
  };
}

/**
 * A crashed screen must not leave the bottom panel blank for the rest of the session. The page starts anew with what
 * the store has: DroidDeck ignores location.reload(), and a tap that does nothing is worse than none.
 */
export class Boundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  override state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  override render() {
    if (!this.state.error) return this.props.children;
    return (
      <button type="button" onClick={() => this.setState({ error: null })} style={{ all: "unset", padding: 16 }}>
        This screen hit a problem. Tap to try again.
      </button>
    );
  }
}
