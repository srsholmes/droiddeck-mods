import { Frame } from "../parts/frame.tsx";

/** A screen with one thing to say. */
export function MessageScreen({ title, text }: { title: string; text?: string | undefined }) {
  return (
    <main className="h-full p-1.5 pt-1">
      <Frame className="flex h-full flex-col justify-center gap-3 px-10">
        <h1 className="title text-[29px] leading-[33px]">{title}</h1>
        {text && <p className="text-[19px] leading-[25px]">{text}</p>}
      </Frame>
    </main>
  );
}
