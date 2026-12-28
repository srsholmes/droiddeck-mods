import "./main.css";
import { App, type Page } from "./app.tsx";
import { startArt } from "./art/library.ts";
import { mount } from "./companion.ts";

// The preview on the Mac has no app id. There "?art" reads the files in game-files/, and a fixture called
// "food-..." opens on that page ("season-told-..." with the season already named), so the check sees every page.
const inDroidDeck = window.droiddeck.info.appId !== null;
const preview = new URLSearchParams(inDroidDeck ? "" : location.search);
if (inDroidDeck || preview.has("art")) startArt(window.droiddeck);
const fixture = preview.get("fixture") ?? "";
const start = (["food", "craft", "season"] as Page[]).find((page) => fixture.startsWith(`${page}-`));

mount(<App start={start} asked={fixture.startsWith("season-told-")} />);
