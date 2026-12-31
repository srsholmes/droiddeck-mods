import { UNSUPPORTED } from "@mods/ui";

/** On Suit when health and ammo can't be found in this version of the game. The place still works. */
export const RefusedScreen = () => (
  <div className="lift flex flex-1 flex-col justify-end px-5 pb-6">
    <h1 className="text-[2rem] leading-tight">{UNSUPPORTED.title}</h1>
    <p className="mt-2 max-w-[28rem] text-[1.15rem]">The game itself is fine. Its health and ammo were not found, so only Place works.</p>
  </div>
);
