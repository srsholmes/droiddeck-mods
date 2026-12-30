import { expect, test } from "vitest";
import { forSave, looked, unseen, type Kept } from "./seen.ts";

const save = (played: number) => ({ slot: 1, load: 1, played });
const kept: Kept = { played: 90, topics: { crest: ["pin"] } };

test("only what came since the player last looked is new", () => {
  expect(unseen(kept, "crest", ["pin", "needle"])).toEqual(["needle"]);
  expect(unseen(looked(kept, "crest", ["pin", "needle"])!, "crest", ["pin", "needle"])).toEqual([]);
});

test("a list nobody kept before is not new, and an empty one is remembered as empty", () => {
  expect(unseen(kept, "tasks", ["a", "b"])).toEqual([]);
  expect(unseen(looked(kept, "tasks", [])!, "tasks", ["a"])).toEqual(["a"]);
});

test("what the game hides for a while is still known afterwards", () => {
  const later = looked(kept, "crest", []) ?? kept;
  expect(unseen(later, "crest", ["pin"])).toEqual([]);
});

test("nothing to write when nothing changed", () => expect(looked(kept, "crest", ["pin"])).toBeUndefined());

test("a new game in the same slot starts over, the same game goes on", () => {
  expect(forSave(kept, save(0)).topics).toEqual({});
  expect(forSave(kept, save(95)).topics).toEqual(kept.topics);
  expect(forSave({ played: 2, topics: { crest: [] } }, save(4)).topics).toEqual({ crest: [] });
  // A whole game in one sitting is kept as opened at 0, like the next one in the slot.
  expect(forSave({ played: 0, load: 7, topics: kept.topics }, save(0)).topics).toEqual({});
  expect(forSave({ played: 5, load: 7, topics: kept.topics }, save(2)).topics).toEqual({});
  // The page was loaded again while it is played.
  expect(forSave({ played: 0, load: 1, topics: kept.topics }, save(0)).topics).toEqual(kept.topics);
  expect(forSave(undefined, save(300)).topics).toEqual({});
});
