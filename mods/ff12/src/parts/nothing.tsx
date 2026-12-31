/** A page that has nothing to show, and what would change that. */
export function Nothing({ title, text }: { title: string; text: string }) {
  return (
    <main className="absolute inset-0 grid place-items-center p-8">
      <div className="plate max-w-[380px] px-7 py-7 text-center">
        <h1 className="title struck text-[25px] leading-[30px]">{title}</h1>
        <p className="soft pt-2">{text}</p>
      </div>
    </main>
  );
}
