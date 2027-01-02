import { PlaceSticker } from "../parts/wall.tsx";

/** Words on the empty wall. */
export function Message({ title, text, place }: { title: string; text: string; place?: string }) {
  return (
    <main className="flex h-full flex-col px-6 pb-4 pt-4">
      <div className="h-12 shrink-0">{place && <PlaceSticker name={place} />}</div>
      <div className="my-auto">
        <h1 className="sprayed text-[54px] font-bold leading-[0.98]">{title}</h1>
        <p className="mt-4 max-w-[460px] text-[23px] font-semibold leading-7 text-ink [text-shadow:0_2px_3px_rgb(0_0_0/0.8)]">{text}</p>
      </div>
    </main>
  );
}
