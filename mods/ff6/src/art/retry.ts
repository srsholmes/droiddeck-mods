/** Runs `load`, and again after each pause while it fails: a file can be busy while the game starts. "failed" is told at once, a later success takes its place. Returns how to stop. */
export function keepTrying<T>(load: () => Promise<T>, tell: (value: T | "failed", error?: unknown) => void, pauses = [1000, 4000, 15_000]): () => void {
  let stopped = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const run = (left: number[]) =>
    void load().then(
      (value) => {
        if (!stopped) tell(value);
      },
      (error: unknown) => {
        if (stopped) return;
        tell("failed", error);
        if (left.length) timer = setTimeout(run, left[0], left.slice(1));
      },
    );
  run(pauses);
  return () => {
    stopped = true;
    clearTimeout(timer);
  };
}
