import { Piece } from "../parts/piece.tsx";
import { Card, PlateButton } from "../parts/plates.tsx";

/** One thing to say on the whole page: waiting, another version, stopped. */
export const Message = ({ title, text, onSetup }: { title: string; text: string; onSetup: () => void }) => (
  <Card>
    <main className="flex h-full flex-col justify-center">
      <div className="absolute right-2.5 top-2">
        <PlateButton shape="setup" label="Setup" onClick={onSetup} />
      </div>
      <div className="mb-7 ml-6 h-[84px]">
        <Piece
          name="giant"
          size={6}
          plain={
            <svg data-icon width="84" height="84" viewBox="0 0 20 20" aria-hidden>
              <circle cx="10" cy="10" r="7.5" fill="none" stroke="#a86a00" strokeWidth="4.4" />
              <circle cx="10" cy="10" r="7.5" fill="none" stroke="#ffd21c" strokeWidth="3" />
            </svg>
          }
        />
      </div>
      <h1 className="plate plate-white -ml-5 max-w-[96%] self-start py-2 pl-11 pr-9 text-[31px] leading-9">{title}</h1>
      <p className="plate -ml-5 max-w-[92%] self-start py-2 pl-11 pr-6 text-[19px] leading-6">{text}</p>
    </main>
  </Card>
);
