import { expect, test } from "vitest";
import { retry } from "./retry.ts";

/** Fails so many times, then works. */
async function run(fails: number, over?: () => boolean) {
  const waited: number[] = [];
  let calls = 0;
  const work = async () => {
    if (++calls <= fails) throw new Error(`try ${calls}`);
  };
  const error = await retry(work, [1, 5], over, async (ms) => void waited.push(ms)).then(
    () => undefined,
    (e: Error) => e.message,
  );
  return { calls, waited, error };
}
test("tries again after a while, a few times, then gives up", async () => {
  expect(await run(0)).toEqual({ calls: 1, waited: [], error: undefined });
  expect(await run(1)).toEqual({ calls: 2, waited: [1], error: undefined });
  expect(await run(9)).toEqual({ calls: 3, waited: [1, 5], error: "try 3" });
});
test("stops when nobody needs it any more", async () => {
  expect(await run(9, () => true)).toEqual({ calls: 1, waited: [1], error: undefined });
});
