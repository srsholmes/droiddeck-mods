import { Component, createContext, useContext, useSyncExternalStore, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import type { CommandArgs, CommandName, Protocol, TopicData, TopicName } from "./protocol.ts";
import { createStore, type CompanionStore, type LinkState } from "./store.ts";

export { createSettings } from "./settings.ts";

/**
 * Typed hooks for one protocol. Call once, in src/companion.ts:
 *   export const { mount, useTopic, useLink, useCommand } = createCompanion(protocol);
 */
export function createCompanion<P extends Protocol>(protocol: P) {
  const Context = createContext<CompanionStore<P> | null>(null);
  const useStore = () => {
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

/** A crashed screen must not leave the bottom panel blank for the rest of the session. */
class Boundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  override state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  override render() {
    if (!this.state.error) return this.props.children;
    return (
      <button type="button" onClick={() => location.reload()} style={{ all: "unset", padding: 16 }}>
        This screen hit a problem. Tap to reload.
      </button>
    );
  }
}
