import { expect, test } from "vitest";
import { ammoName, ammoText, mapName, powerName, powerText, readWords } from "./words.ts";

const FILE = `[DisUISelectionType]\r
Blink=Hop\r
Blink_1_Description=- Goes a little way. \r
Blink_2_Description=- Goes far.\\r\\rTips:\\rLong story\r
; a remark=1\r
[DisAmmoType]\r
Arrow="Quill"\r
Arrow_Description=Flies = lands.\r
[MapNames]\r
L_Mill_P=The Mill\r
`;
const wide = Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(FILE, "utf16le")]);
const plain = Buffer.from(FILE, "latin1");

test.each([
  ["16-bit letters", wide],
  ["plain letters", plain],
])("reads a file in %s", (_, bytes) => {
  const words = readWords(new Uint8Array(bytes).buffer);
  expect(powerName(words, "Blink")).toBe("Hop");
  expect(powerText(words, "Blink", 1)).toBe("Goes a little way.");
  expect(powerText(words, "Blink", 2)).toBe("Goes far."); // without the tips
  expect(powerText(words, "Blink", 3)).toBeUndefined();
  expect([mapName(words, "L_Mill_P"), mapName(words, "L_Gone_P"), mapName(words, undefined)]).toEqual(["The Mill", undefined, undefined]);
  expect(ammoName(words, "Arrow")).toBe("Quill");
  expect(ammoText(words, "Arrow")).toBe("Flies = lands.");
});

test("no file is no words", () => {
  expect(powerName(undefined, "Blink")).toBeUndefined();
  expect(readWords(new ArrayBuffer(0)).size).toBe(0);
});
