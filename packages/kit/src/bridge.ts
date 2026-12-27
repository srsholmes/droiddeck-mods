/** What DroidDeck's /droiddeck/bridge.js puts on window. Source: DroidDeck docs, bottom-screen-companion-api.md. */
export type BridgeStatus = "waiting" | "connected" | "port_busy";

export interface DroidDeckBridge {
  info: { appId: number | null; id: string; version: string; gameFiles: boolean; commands: boolean };
  onMessage(fn: (line: string) => void): void;
  onStatus(fn: (status: BridgeStatus) => void): void;
  /** False without the "commands" permission or a connection. */
  send(text: string): boolean;
  readGameFile(path: string): Promise<ArrayBuffer>;
  gameFileUrl(path: string): string;
  haptic(ms: number): void;
}

declare global {
  interface Window {
    droiddeck: DroidDeckBridge;
  }
}
