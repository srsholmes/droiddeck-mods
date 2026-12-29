import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

/** Chromium 109, the version on the Thor. scripts/get-chromium-109.sh installs it. */
const CHROMIUM_109 = [process.env.CHROMIUM_109 ?? "", join(homedir(), "Work/personal/toolchains/chromium-109/chrome-mac/Chromium.app/Contents/MacOS/Chromium")];

export const chromiumPath = () => CHROMIUM_109.find((p) => p && existsSync(p));
