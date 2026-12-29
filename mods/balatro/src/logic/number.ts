/** A number as the game writes it: 12,480, and from a hundred billion on 1.234e11. `from`: earlier, where there is less room. */
export function number(value: number, from = 1e11): string {
  if (!Number.isFinite(value)) return "naneinf";
  if (Math.abs(value) >= from) {
    let power = Math.floor(Math.log10(Math.abs(value)));
    let digits = (value / 10 ** power).toFixed(3);
    if (digits.startsWith("10")) [digits, power] = [(value / 10 ** (power + 1)).toFixed(3), power + 1];
    return `${digits}e${power}`;
  }
  const places = Number.isInteger(value) || Math.abs(value) >= 1000 ? 0 : Math.abs(value) >= 100 ? 1 : 2;
  return value.toLocaleString("en-US", { maximumFractionDigits: places });
}

export const dollars = (value: number) => `${value < 0 ? "-" : ""}$${Math.abs(value)}`;
