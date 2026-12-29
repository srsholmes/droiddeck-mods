import { Painting } from "../parts/art.tsx";

/** The Battle tab while nobody fights. */
export function NoBattle({ broken }: { broken: boolean }) {
  return (
    <main className="absolute inset-0 flex flex-col justify-end p-6">
      <Painting place="gagazet" shade="linear-gradient(#070d2400 35%,#070d24d8 82%)" />
      <h1 className="say relative text-[30px] leading-[36px]">{broken ? "The battle could not be read" : "No battle now"}</h1>
      <p className="say relative mt-1 text-muted">{broken ? "Trying again every few seconds." : "This opens by itself when one starts."}</p>
    </main>
  );
}
