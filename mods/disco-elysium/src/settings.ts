import { createSettings } from "@mods/kit/react";

export type Page = "case" | "skills" | "effects" | "setup";
const pages: readonly unknown[] = ["case", "skills", "effects"];

/** The page that was open last. Setup is not kept: a new evening starts with the game. */
export const { useSettings, change } = createSettings("disco-elysium.settings", { page: "case" as Page }, ({ page }) =>
  pages.includes(page) ? { page: page as Page } : {},
);
