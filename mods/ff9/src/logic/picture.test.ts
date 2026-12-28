import { expect, test, vi } from "vitest";
import { whenReal } from "./picture.ts";

const load = (naturalWidth: number, stop = false) => {
  const image: { naturalWidth: number; src: string; onload: (() => void) | null } = { naturalWidth, src: "", onload: null };
  const then = vi.fn();
  const cancel = whenReal("art/logo.png?v=1", then, image as never);
  expect(image.src).toBe("art/logo.png?v=1");
  expect(then).not.toHaveBeenCalled();
  if (stop) cancel();
  image.onload?.();
  return then.mock.calls.length;
};

test("a remembered picture counts once it has loaded, the empty file of a new install does not", () => {
  expect(load(800)).toBe(1);
  expect(load(1)).toBe(0);
  expect(load(800, true)).toBe(0);
});
