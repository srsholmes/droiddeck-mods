import { expect, test } from "vitest";
import { openBundle } from "./bundle.ts";
import { lz4 } from "./lz4.ts";

test("lz4: literals, then a copy that overlaps itself", () => {
  // 1 literal "a", then 7 bytes from 1 back, then the literal "b".
  expect(new TextDecoder().decode(lz4(new Uint8Array([0x13, 97, 1, 0, 0x10, 98]), 9))).toBe("aaaaaaaab");
});

test("lz4: damaged data is an error, not garbage or an endless loop", () => {
  expect(() => lz4(new Uint8Array([0x13, 97, 9, 0]), 9)).toThrow();
  expect(() => lz4(new Uint8Array([0xf0, 255]), 9)).toThrow();
});

test("a file that is no bundle is an error", () => {
  expect(() => openBundle(new ArrayBuffer(0))).toThrow();
  expect(() => openBundle(new TextEncoder().encode("UnityFS\0 but nothing after it").buffer as ArrayBuffer)).toThrow();
});
