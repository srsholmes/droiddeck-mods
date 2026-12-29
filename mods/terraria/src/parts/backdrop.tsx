import type { Me, World } from "../protocol.ts";
import { darkness } from "../logic/clock.ts";
import { usePicture } from "../art/pictures.tsx";

/** The large painted scenes, by the number of the small map painting they go with. Underground there are only the small ones. */
const LARGE: Record<number, number> = { 1: 9, 3: 10, 6: 8, 7: 7, 8: 6, 9: 4, 10: 3, 11: 1, 12: 2, 20: 5, 27: 9, 37: 8, 38: 7, 39: 6 };
/** Without pictures: a sky and ground of about the right colour. */
const PLAIN = { up: "linear-gradient(#3b4fae, #6f8fd8 45%, #2f6b57 62%, #16342c)", down: "radial-gradient(80% 70% at 55% 40%, #4a3b34, #1c1620 75%)" };

/** The place the player is in, as the game paints it, behind everything. */
export function Backdrop({ me, world, dim }: { me: Me | undefined; world: World | undefined; dim: number }) {
  const small = me?.painting ?? 1;
  const large = LARGE[small];
  const big = usePicture(large ? `SplashScreens/Splash_${large}_0` : undefined);
  const little = usePicture(`MapBG${small}`);
  // The small one is there at once and stands in until the large one is open.
  const picture = big ?? little;
  const red = world?.events.includes("blood-moon") || world?.events.includes("eclipse");
  const dark = me?.underground ? 0 : darkness(world);
  return (
    <div data-clip aria-hidden className="absolute inset-0 overflow-hidden bg-ground">
      <div
        className={`absolute inset-0 bg-cover bg-center ${big ? "" : "[image-rendering:pixelated]"}`}
        style={{ backgroundImage: picture ? `url("${picture.url}")` : me?.underground ? PLAIN.down : PLAIN.up }}
      />
      {/* Night: the same place in blue light, or red under a blood moon. */}
      <div
        className="absolute inset-0 mix-blend-multiply transition-opacity duration-1000"
        style={{ background: red ? "#a8343c" : "#2a357e", opacity: red ? 0.85 : dark }}
      />
      <div className="absolute inset-0" style={{ background: `rgb(8 9 28 / ${dim})` }} />
      <div
        className="torch absolute inset-x-0 bottom-0 h-1/2"
        style={{ background: "radial-gradient(60% 80% at 50% 115%, rgb(255 170 70 / 0.28), transparent)" }}
      />
      <div className="absolute inset-0" style={{ boxShadow: "inset 0 0 70px 12px rgb(4 5 20 / 0.75)" }} />
    </div>
  );
}
