/** One thing to say on the whole page: waiting, another version, stopped. */
export const Message = ({ title, text }: { title: string; text: string }) => (
  <main className="flex min-h-0 flex-1 flex-col justify-end gap-2 p-6">
    <div className="shade px-5 py-4">
      <h1 className="text-[30px] leading-tight">{title}</h1>
      <p className="mt-1 text-[20px] leading-snug text-muted">{text}</p>
    </div>
  </main>
);
