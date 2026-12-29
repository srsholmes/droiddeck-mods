import type { LinkState } from "@mods/kit";
import { SilenceNote } from "@mods/ui";

/** Over a screen full of numbers: they stand still while the line is quiet. It stays in sight when the screen scrolls. */
export const Quiet = ({ link }: { link: LinkState }) => (
  <SilenceNote link={link} className="sticky top-0 z-10 shrink-0 bg-accent px-4 py-0.5 text-base text-ground" />
);
