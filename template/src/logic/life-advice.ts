/** Example of a rule: a pure function with a test, no React. */
export function lifeAdvice(life: number, maxLife: number): string | undefined {
  return life < maxLife * 0.3 ? "Heal before the next room" : undefined;
}
