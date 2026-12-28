const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** Does it again after each of these waits (ms) while it fails; the last error is thrown. over: nobody needs it any more. */
export async function retry(work: () => Promise<void>, waits: readonly number[], over: () => boolean = () => false, wait = sleep): Promise<void> {
  for (let i = 0; ; i++) {
    try {
      return await work();
    } catch (e) {
      if (i >= waits.length) throw e;
      await wait(waits[i]!);
      if (over()) return;
    }
  }
}
