import { expect, test } from "vitest";
import { art } from "./art.ts";

const kept = (name: string) => art.keep.some(([rule]) => rule.test(name));

// One icon from every folder that the game's own list of traits points to.
test.each([
  "GUI\\Screens\\BoonIcons\\Zeus_01",
  "GUI\\Screens\\AwardMenu\\old_spiked_collar_06",
  "GUI\\Screens\\AwardMenu\\feather",
  "GUI\\Screens\\AwardMenu\\Legendary\\Meg_01",
  "GUI\\Screens\\ShopIcons\\light_of_ixion_08",
  "GUI\\Screens\\WeaponEnchantmentIcons\\fist_base_icon",
  "GUI\\HUD\\HealthBar_1upChaos",
])("reads the picture %s", (name) => expect(kept(name)).toBe(true));

test.each([
  "GUI\\Screens\\AwardMenu\\KeepsakeRankLevelBarFill\\KeepsakeRankLevelBarFill0019",
  "GUI\\Screens\\AwardMenu\\KeepsakeMaxGift\\Zeus",
  "GUI\\Screens\\AwardMenu\\keepsake_backing_menu",
  "GUI\\Screens\\AwardMenu\\legendRank_1",
  "GUI\\Screens\\AwardMenu\\Legendary\\UpgradeButton",
  "GUI\\Screens\\ShopIcons\\hydralite_05_small",
])("leaves out %s, which is part of a menu", (name) => expect(kept(name)).toBe(false));
