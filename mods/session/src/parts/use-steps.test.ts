// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, test, vi } from "vitest";
import type { Spot3 } from "../logic/place.ts";
import { useSteps } from "./use-steps.ts";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
afterEach(() => void vi.useRealTimers());

function ride() {
  vi.useFakeTimers({ toFake: ["setInterval", "clearInterval", "performance"] });
  const seen: (Spot3 | undefined)[] = [];
  const Rider = ({ told }: { told: Spot3 | undefined }) => (seen.push(useSteps(told)), null);
  const root = createRoot(document.createElement("div"));
  return {
    seen,
    tell: (told: Spot3 | undefined) => act(() => root.render(createElement(Rider, { told }))),
    wait: (ms: number) => act(() => vi.advanceTimersByTime(ms)),
  };
}

test("rides in steps and ends where he is", () => {
  const { seen, tell, wait } = ride();
  tell([0, 0, 0]);
  tell([5, 0, 0]);
  wait(200);
  expect(seen.at(-1)![0]).toBeCloseTo(2);
  wait(1000);
  expect(seen.at(-1)).toEqual([5, 0, 0]);
  const renders = seen.length;
  wait(5000);
  expect(seen.length).toBe(renders);
});
test("the same object while he stands still: at the start, after a jump, and after a tiny move", () => {
  const { seen, tell, wait } = ride();
  const stands = () => {
    const at = seen.at(-1);
    for (let i = 0; i < 4; i++) (wait(150), tell([...at!]), expect(seen.at(-1)).toBe(at));
  };
  (tell([0, 0, 0]), stands());
  (tell([500, 0, 0]), expect(seen.at(-1)).toEqual([500, 0, 0]), stands());
  (tell([500.1, 0, 0]), wait(1000), stands());
});
