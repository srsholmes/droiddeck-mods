import "./main.css";
import { App } from "./app.tsx";
import { startArt } from "./art/library.ts";
import { mount } from "./companion.ts";

// The preview on the Mac has no app id. There "?art" reads the files in game-files/.
if (window.droiddeck.info.appId !== null || new URLSearchParams(location.search).has("art")) startArt(window.droiddeck);

mount(<App />);
