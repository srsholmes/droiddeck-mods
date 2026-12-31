import type { LinkState } from "@mods/kit";
import { useLinkWords } from "@mods/ui";
import { PAINTING } from "../art/art.ts";
import { Picture } from "../parts/picture.tsx";
import { LOG } from "./setup.tsx";

/** Before the game talks: the potato alone on its stage. */
export function WaitingScreen({ link }: { link: LinkState }) {
  const words = useLinkWords(link, "Brotato", { log: LOG });
  return (
    <main className="outlined flex h-full flex-col items-center justify-center gap-1.5 px-8 pb-6 text-center">
      <Picture path={PAINTING.potato} className="min-h-0 w-[440px] max-w-full flex-1 !object-cover [object-position:50%_78%]" />
      <h1 className="text-[33px] font-extrabold leading-none">{words?.title}</h1>
      <p className="text-[18px] leading-tight">{words?.text}</p>
    </main>
  );
}
