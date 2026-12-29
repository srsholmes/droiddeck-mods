/** The file could not be opened now. Unlike a file that reads differently, it may work a little later. */
export class Busy extends Error {}

/**
 * Runs the steps one after the other, whatever becomes of each. Those that met a busy file are run again after each pause:
 * the device has a lot to do while the game starts.
 */
export async function keepTrying(steps: (() => Promise<void>)[], tell: (error: Error) => void, pauses = [2000, 10_000, 30_000]) {
  for (let turn = 0; steps.length; turn++) {
    const again: typeof steps = [];
    for (const step of steps)
      try {
        await step();
      } catch (e) {
        tell(e as Error);
        if (e instanceof Busy) again.push(step);
      }
    steps = again;
    if (turn >= pauses.length) return;
    if (steps.length) await new Promise((r) => setTimeout(r, pauses[turn]));
  }
}
