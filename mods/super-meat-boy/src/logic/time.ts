/** 9.876 as "9.88", 75.5 as "1:15.50". */
export function seconds(time: number): string {
  const hundredths = Math.round(time * 100);
  const [m, rest] = [Math.floor(hundredths / 6000), (hundredths % 6000) / 100];
  return m ? `${m}:${rest.toFixed(2).padStart(5, "0")}` : rest.toFixed(2);
}

/** Only a time under the A+ time counts; the same time does not. */
export const isAPlus = (time: number, par: number): boolean => time < par;

/** What a best time lacks to an A+: the difference of the two times as they are shown, never 0 while one is missing. */
export const missing = (time: number, par: number): number | undefined =>
  isAPlus(time, par) ? undefined : Math.max(1, Math.round(time * 100) - Math.round(par * 100)) / 100;
