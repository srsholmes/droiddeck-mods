/** A full-panel message: waiting, no run yet, something is wrong. */
export function Notice({ title, text }: { title: string; text: string }) {
  return (
    <main className="flex h-full flex-col justify-center gap-2 p-6">
      <h1 className="font-display text-2xl">{title}</h1>
      <p className="text-lg text-muted">{text}</p>
    </main>
  );
}
