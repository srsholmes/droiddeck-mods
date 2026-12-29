import { expect, test } from "vitest";
import { art } from "./art.ts";

const kept = (name: string) => art.keep.some(([rule]) => rule.test(name));

// One icon from every folder that the game's own list of traits points to.
test.each([
  "GUI\\Screens\\BoonIcons\\Zeus_01",
  "GUI\\Screens\\AwardMenu\\Keepsake_27",
  "GUI\\Screens\\ShopIcons\\Shop_42",
  "GUI\\Screens\\FamiliarIcons\\familiars_frog_01",
])("reads the picture %s", (name) => expect(kept(name)).toBe(true));

test.each([
  "GUI\\Screens\\AwardMenu\\EquippedLoop\\EquippedLoop0001",
  "GUI\\Screens\\AwardMenu\\KeepsakeMaxGift\\KeepsakeMaxGift_big\\Zeus",
  "GUI\\Screens\\AwardMenu\\keepsake_frame_1",
  "GUI\\Screens\\ShopIcons\\Shop_37_Small",
  "GUI\\Screens\\FamiliarIcons\\skin_frog01",
])("leaves out %s, which is part of a menu", (name) => expect(kept(name)).toBe(false));
