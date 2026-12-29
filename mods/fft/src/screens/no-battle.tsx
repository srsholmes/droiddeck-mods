/** The Battle page while nobody fights. */
export function NoBattle({ broken }: { broken: boolean }) {
  return (
    <main className="flex h-full items-end p-6">
      <div className="paper paper-plate w-full px-4 py-4">
        <h1 className="title text-[28px] leading-[32px]">{broken ? "The battle could not be read" : "No battle now"}</h1>
        <p>{broken ? "Setup says why" : "This opens by itself when one starts"}</p>
      </div>
    </main>
  );
}

/** Under a battle in which nothing has moved for long. */
export function OldBattle() {
  return (
    <p className="shrink-0 bg-[#0d1d21e6] py-1 text-center text-[16px] font-bold text-[#eadfbd]">Nothing has moved for a while. This battle may be over</p>
  );
}
