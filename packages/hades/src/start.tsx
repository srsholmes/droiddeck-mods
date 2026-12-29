import "./painted.css";
import { App } from "./app.tsx";
import { Art } from "./art/art.ts";
import { ArtContext } from "./art/react.ts";
import { runWorker } from "./art/worker.ts";
import { companion } from "./companion.ts";
import type { Game } from "./game.ts";
import { displayPlaces } from "./display.ts";
import { hintSettings } from "./hints.ts";

/** Starts the page. The same script also runs as the worker that decodes the game's pictures: there it finds no document. */
export function start(game: Game): void {
  if (typeof document === "undefined") return runWorker(globalThis as never);
  const art = new Art(game.art, window.droiddeck);
  void art.start();
  const settings = hintSettings(game.id);
  const places = displayPlaces(game.id);
  companion.mount(
    <ArtContext value={art}>
      <App game={game} settings={settings} places={places} />
    </ArtContext>,
  );
}
