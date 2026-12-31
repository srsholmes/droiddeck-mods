/** Hex from the helper as bytes. */
export const bytes = (hex: string): Uint8Array => Uint8Array.from({ length: hex.length >> 1 }, (_, i) => parseInt(hex.slice(2 * i, 2 * i + 2), 16));
export const bit = (b: ArrayLike<number>, n: number): boolean => n >= 0 && (((b[n >> 3] ?? 0) >> (n & 7)) & 1) === 1;
