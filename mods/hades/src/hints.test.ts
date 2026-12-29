// @vitest-environment happy-dom
import { join } from "node:path";
import { testDisplay, testHints } from "../../../packages/hades/src/testing.tsx";
import { game } from "./game.ts";

testHints(game, join(import.meta.dirname, "../fixtures"));
testDisplay(game, join(import.meta.dirname, "../fixtures"));
