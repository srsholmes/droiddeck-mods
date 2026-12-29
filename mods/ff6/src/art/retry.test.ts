import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { keepTrying } from "./retry.ts";

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

const after = (failures: number) => {
  let n = 0;
  return vi.fn(() => (n++ < failures ? Promise.reject(new Error("busy")) : Promise.resolve("map")));
};

test("a load that failed is tried again, and the page hears both", async () => {
  const told: string[] = [];
  const load = after(2);
  keepTrying(load, (v) => told.push(v));
  await vi.advanceTimersByTimeAsync(0);
  expect(told).toEqual(["failed"]);
  await vi.advanceTimersByTimeAsync(60_000);
  expect(told).toEqual(["failed", "failed", "map"]);
  expect(load).toHaveBeenCalledTimes(3);
});

test("it gives up in the end, and stops when nobody asks any more", async () => {
  const never = after(99);
  keepTrying(never, () => {});
  await vi.advanceTimersByTimeAsync(600_000);
  expect(never).toHaveBeenCalledTimes(4);
  const left = after(99);
  const tell = vi.fn();
  const stop = keepTrying(left, tell);
  stop();
  await vi.advanceTimersByTimeAsync(600_000);
  expect(left).toHaveBeenCalledTimes(1);
  expect(tell).not.toHaveBeenCalled();
});
