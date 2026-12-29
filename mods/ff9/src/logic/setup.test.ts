import { expect, test } from "vitest";
import { activeMods, lastStart, stage } from "./setup.ts";

const ini = (names: string) => `[Graphics]\r\nFolderNames = "no"\r\n[Mod]\r\nFolderNames = ${names}\r\nPriorities = "DroidDeckCompanion"\r\n`;

test("reads the ticked mods from Memoria.ini", () => {
  expect(activeMods(ini('"2K Video Pack - Ultimate Remaster", "MoguriMain/", "HDChocographs"'))).toEqual([
    "2K Video Pack - Ultimate Remaster",
    "MoguriMain",
    "HDChocographs",
  ]);
  expect(activeMods(ini(""))).toEqual([]);
});

test("each way of not being connected has its own screen", () => {
  const on = ini('"MoguriMain", "DroidDeckCompanion"');
  expect(stage(null).kind).toBe("waiting");
  expect(stage({ ini: null, log: null }).kind).toBe("no-memoria");
  expect(stage({ ini: ini('"MoguriMain"'), log: null }).kind).toBe("tick");
  expect(stage({ ini: on, log: null }).kind).toBe("waiting");
  expect(stage({ ini: on, log: null, patched: false }).kind).toBe("unpatched");
});

test("the log tells how far the last start got", () => {
  expect(lastStart("not started yet\n")).toBeNull();
  expect(lastStart(null)).toBeNull();
  const log =
    "2026-12-28 10:00:01 1/4 loader ran\r\n2026-12-28 10:00:09 stopped, the game goes on without it: System.IO.FileNotFoundException\r\n   at Somewhere\r\n";
  expect(lastStart(log)).toEqual({ at: "2026-12-28 10:00:01", reached: 1, problem: "stopped, the game goes on without it: System.IO.FileNotFoundException" });
});
