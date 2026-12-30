import { expect, test } from "vitest";
import { readChapterFile } from "./chapter-file.ts";

test("names, A+ times and warp zones by record", () => {
  const levels =
    readChapterFile(`chapter\r\n{\r\n\tname = "Made up";\r\n}\r\nnormlevel\r\n{\r\n\tfile = "a";\r\n\tname = "Two words";\r\n\tpar = 9.5;\r\n\tid = 3;\r\n}
altlevel { file="b"; name="Dark"; par=12; warpid = 2; id=23; }
warp { name="Zone"; id=1; }
warp1level { file="c"; name="Old"; par = 20.0; id=40; }`);
  expect([...levels]).toEqual([
    [3, { name: "Two words", par: 9.5, warp: undefined }],
    [23, { name: "Dark", par: 12, warp: 2 }],
    [40, { name: "Old", par: 20, warp: undefined }],
  ]);
});
test("a level without id or with nonsense in it does no harm", () => {
  expect(readChapterFile("normlevel { name=x; par=1; } normlevel { id=9999; } altlevel { id = 1; par = abc; warpid = -1; }")).toEqual(
    new Map([[1, { name: undefined, par: undefined, warp: undefined }]]),
  );
  expect(readChapterFile("")).toEqual(new Map());
});
