/** A screen with one thing to say, over the lights of the city. */
export function MessageScreen({ title, text }: { title: string; text?: string | undefined }) {
  return (
    <main className="skyline flex h-full flex-col items-center justify-center gap-3 px-10 pb-16 text-center">
      <h1 className="neon-text font-sign text-[30px] leading-[36px]">{title}</h1>
      {text && <p className="max-w-[430px] text-[20px] leading-[26px]">{text}</p>}
    </main>
  );
}
