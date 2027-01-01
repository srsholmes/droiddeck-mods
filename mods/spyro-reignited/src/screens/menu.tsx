import { GAMES } from "../data/levels.ts";
import { Plank } from "../parts/frame.tsx";

const BOOKS = [
  { game: 1, cover: "art art-book-1" },
  { game: 2, cover: "art art-book-2" },
  { game: 3, cover: "art art-book-3" },
] as const;

/** The main menu: nothing is played yet. */
export function MenuScreen() {
  return (
    <main className="flex h-full flex-col items-center px-3 pt-3">
      <Plank className="shrink-0 px-8">
        <h1 className="font-display text-[31px] text-cream">Choose a game</h1>
      </Plank>
      <ul className="flex min-h-0 w-full flex-1 gap-2 pt-2">
        {BOOKS.map(({ game, cover }) => (
          <li key={game} className="flex min-w-0 flex-1 flex-col items-center">
            <span data-icon aria-hidden className={`${cover} min-h-0 w-full flex-1`} />
            <p className="grid h-[58px] place-items-center text-center font-display text-[24px] leading-6 text-cream shade">{GAMES[game].name}</p>
          </li>
        ))}
      </ul>
    </main>
  );
}
