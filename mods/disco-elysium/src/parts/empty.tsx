/** Why there is nothing to show; see whyNot(). */
export type Trouble = { title: string; text: string } | undefined;

/** A page with nothing on it, and why. */
export function Empty({ title, text }: { title: string; text?: string }) {
  return (
    <div className="shade grid h-full place-content-center gap-1 p-8 text-center">
      <p className="label text-[24px]">{title}</p>
      {text && <p className="text-muted">{text}</p>}
    </div>
  );
}
