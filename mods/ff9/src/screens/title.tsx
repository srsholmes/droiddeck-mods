import { Backdrop } from "../parts.tsx";
import type { Status } from "../protocol.ts";

/** Connected, but no party to show yet. */
export function TitleScreen({ status }: { status?: Status }) {
  const off = status?.party === "off";
  return (
    <main className="relative isolate flex h-full flex-col justify-end p-5">
      <Backdrop who={0} dim={0.15} position="60% 20%" />
      <div className="shade">
        <h1 className="font-display text-[34px] leading-tight">{off ? "Party unknown" : "Connected"}</h1>
        <p className="mt-1 text-[21px]">
          {off ? "This game version is different. See More." : status?.screen === "title" || !status ? "Load your game to begin." : "Reading your party."}
        </p>
      </div>
    </main>
  );
}
