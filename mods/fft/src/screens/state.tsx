/** The whole screen for one message: waiting, another version of the game, reading stopped. */
export function StateScreen({ title, text, onSetup }: { title: string; text: string; onSetup?: (() => void) | undefined }) {
  return (
    <main className="scene flex h-full items-end justify-end p-6 portrait:justify-center">
      <div className="mb-3 flex w-[306px] flex-col items-center gap-7">
        <div className="paper paper-plate w-full px-4 py-5 text-center">
          <h1 className="title text-[28px] leading-[30px]">{title}</h1>
          <p className="mt-1.5">{text}</p>
        </div>
        {onSetup && (
          <button type="button" onClick={onSetup} className="paper paper-button title h-[52px] w-[180px] text-[24px]">
            Setup
          </button>
        )}
      </div>
    </main>
  );
}
