import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { GONE_MS, whenGone } from "./use-gone.ts";

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

test("a short drop keeps the page, a long silence means the game was closed", () => {
  const then = vi.fn();
  const back = whenGone(then);
  vi.advanceTimersByTime(GONE_MS - 1);
  back();
  vi.advanceTimersByTime(GONE_MS);
  expect(then).not.toHaveBeenCalled();
  whenGone(then);
  vi.advanceTimersByTime(GONE_MS);
  expect(then).toHaveBeenCalledOnce();
});
