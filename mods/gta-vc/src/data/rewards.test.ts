import { expect, test } from "vitest";
import { nextReward } from "./rewards.ts";

test("the next reward and how many are missing", () => {
  expect(nextReward(0)).toMatchObject({ what: "Body armour", toGo: 10 });
  expect(nextReward(34)).toMatchObject({ what: "Flamethrower", toGo: 6 });
  expect(nextReward(40)).toMatchObject({ what: "Sniper rifle", toGo: 10 });
  expect(nextReward(100)).toBeUndefined();
});
