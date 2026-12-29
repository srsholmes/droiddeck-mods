import { Pic, usePicture } from "../art/pictures.tsx";

const GAME = "Terraria";

/** A calm full-screen message: waiting, the title screen, something is wrong. The game's logo says its name, so a title that is only the name is left out. */
export function Quiet({ title, text, logo = false }: { title: string; text: string; logo?: boolean }) {
  const art = usePicture(logo ? "Logo" : undefined);
  if (art)
    return (
      <div className="flex h-full flex-col items-center justify-center gap-5 p-6 text-center">
        <img src={art.url} alt={GAME} className="w-[430px] max-w-full drop-shadow-[0_8px_12px_rgb(4_5_20/0.7)]" />
        <div className="panel max-w-[430px] px-6 py-3">
          {title !== GAME && <h1 className="font-display text-[26px] leading-tight text-accent">{title}</h1>}
          <p className="text-[21px]">{text}</p>
        </div>
      </div>
    );
  return (
    <div className="grid h-full place-items-center p-6">
      <div className="panel max-w-[430px] px-7 py-5 text-center">
        <h1 className="font-display text-[34px] leading-tight text-accent">{title}</h1>
        <p className="mt-1 text-[19px]">{text}</p>
      </div>
    </div>
  );
}

/** Stands where a screen's content would be when there is nothing to show, with the reason. */
export function Empty({ pic, title, text }: { pic?: string; title: string; text: string }) {
  return (
    <div className="grid h-full place-items-center">
      <div className="panel flex max-w-[460px] items-center gap-4 px-5 py-4">
        {pic && <Pic name={pic} size={56} />}
        <div>
          <h2 className="font-display text-[22px] text-accent">{title}</h2>
          <p className="mt-1">{text}</p>
        </div>
      </div>
    </div>
  );
}
