import "./main.css";
import { App } from "./app.tsx";
import { startArt } from "./art/library.ts";
import { mount } from "./companion.ts";
import { AMMO } from "./protocol.ts";
import { startFeed } from "./feed/start.ts";

// The preview on the Mac has no app id and plays fixtures instead. "?art" there uses the files in game-files/.
const bridge = window.droiddeck;
const inDroidDeck = bridge.info.appId !== null;
if (inDroidDeck) startFeed(bridge);
const preview = new URLSearchParams(inDroidDeck ? "" : location.search);
if (inDroidDeck || preview.has("art")) startArt(bridge);
// A fixture called "chapter..." opens on that tab, and "chapter-hint..." with the hint open, so the check sees them.
// "suit-danger" acts as if every kind of ammo had been carried before, to show the empty ones.
const fixture = preview.get("fixture") ?? "";

mount(<App tab={fixture.startsWith("chapter") ? "chapter" : "suit"} hint={fixture.startsWith("chapter-hint")} seen={fixture === "suit-danger" ? AMMO : []} />);
