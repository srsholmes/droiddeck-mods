import { CREW } from "../data/crew.ts";
import { GREY, REAL } from "../parts/figures.tsx";
import { Sprite } from "../parts/sprite.tsx";
import { Window } from "../parts/window.tsx";

/** One thing to say on the whole page: waiting, another version, stopped. */
export const Message = ({ title, text, sad = false }: { title: string; text: string; sad?: boolean }) => (
  <main className="flex min-h-0 flex-1 p-[9px]">
    <Window className="flex-1" stars>
      <div className="flex h-full flex-col items-center justify-center gap-5 px-7 text-center">
        <span data-icon style={sad ? undefined : { filter: "drop-shadow(0 0 9px rgb(16 240 240 / 0.8))" }}>
          <Sprite name={sad ? "sad" : "happy"} colour={sad ? GREY : CREW[0]!.colour} size={9 * REAL} lit />
        </span>
        <h1 className="number t5">{title}</h1>
        <p className="t4 text-muted">{text}</p>
      </div>
    </Window>
  </main>
);
