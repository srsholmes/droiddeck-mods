/** A screen with one thing to say. */
export function MessageScreen({ title, text }: { title: string; text?: string | undefined }) {
  return (
    <main className="flex h-full flex-col items-start justify-center gap-4 p-8">
      <h1 className="paper px-6 py-3 font-display text-[34px] uppercase leading-[36px]">{title}</h1>
      {text && <p className="max-w-[420px] text-[21px] leading-[27px]">{text}</p>}
    </main>
  );
}
