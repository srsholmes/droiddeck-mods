import { expect, test } from "vitest";
import { writeBundle } from "../../scripts/bundle-writer.ts";
import { openBundle } from "./bundle.ts";

const rgba = Uint8Array.from({ length: 2 * 3 * 4 }, (_, i) => i);
const buffer = (b: Uint8Array) => new Uint8Array(b).buffer;

test("reads texts and pictures by their path", () => {
  const b = openBundle(buffer(writeBundle({ "a/words.csv": "\ufeffid,name\n1,Zoë", "b/up.png": { width: 2, height: 3, rgba }, "odd.txt": "x" })));
  expect(b.paths).toEqual(["a/words.csv", "b/up.png", "odd.txt"]);
  expect(b.text("a/words.csv")).toBe("id,name\n1,Zoë");
  expect(b.text("odd.txt")).toBe("x");
  const p = b.picture("b/up.png");
  expect([p.width, p.height]).toEqual([2, 3]);
  expect([...p.rgba.subarray(0, 8)]).toEqual([...rgba.subarray(16)]); // the bottom row comes first
  expect(() => b.text("b/up.png")).toThrow();
  expect(() => b.picture("nothing.png")).toThrow();
});

test("a damaged file is an error, not nonsense", () => {
  const whole = writeBundle({ "a.png": { width: 2, height: 3, rgba } });
  expect(() => openBundle(buffer(whole.subarray(0, whole.length - 40))).picture("a.png")).toThrow();
  expect(() => openBundle(buffer(new TextEncoder().encode("not a bundle at all\0")))).toThrow();
});

test("a file that is no bundle is an error", () => {
  expect(() => openBundle(new ArrayBuffer(0))).toThrow();
  expect(() => openBundle(new TextEncoder().encode("UnityFS\0 but nothing after it").buffer as ArrayBuffer)).toThrow();
});
