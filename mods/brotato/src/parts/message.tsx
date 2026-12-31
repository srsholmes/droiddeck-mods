/** A few words in the light, when there is nothing to show. */
export function Message({ title, text }: { title: string; text: string }) {
  return (
    <main className="outlined flex h-full flex-col items-center justify-center gap-2 px-10 text-center">
      <h1 className="text-[29px] font-extrabold leading-tight">{title}</h1>
      <p className="text-[18px] leading-tight">{text}</p>
    </main>
  );
}
