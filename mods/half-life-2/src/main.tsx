import "./main.css";
import { App } from "./app.tsx";
import { startArt } from "./art/library.ts";
import { mount } from "./companion.ts";
import { startFeed } from "./feed/start.ts";

// The preview on the Mac has no app id and plays fixtures instead. "?art" there uses the files in game-files/.
const bridge = window.droiddeck;
const inDroidDeck = bridge.info.appId !== null;
if (inDroidDeck) startFeed(bridge);
if (inDroidDeck || new URLSearchParams(location.search).has("art")) startArt(bridge);

mount(<App />);
