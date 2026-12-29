import type { ReactNode } from "react";

/** The full panel: a picture at the back, light and shade over it, the screen on top. */
export function Stage({ back, children }: { back?: ReactNode; children: ReactNode }) {
  return (
    <main className="dusk relative h-full overflow-hidden">
      <div className="absolute inset-0 overflow-hidden" data-clip>
        {back}
      </div>
      <div className="lamp pointer-events-none absolute inset-0" />
      <div className="pointer-events-none absolute inset-0 flex flex-col justify-between gap-2 p-3 [&_button]:pointer-events-auto [&_.window]:pointer-events-auto">
        {children}
      </div>
    </main>
  );
}
