/** An address for finished points, for <img> and CSS. Works on the page and in a worker. Free it with URL.revokeObjectURL. */
export async function rgbaToUrl(
  rgba: Uint8ClampedArray<ArrayBuffer>,
  width: number,
  height: number,
  { type = "image/png", quality }: { type?: "image/png" | "image/jpeg" | "image/webp"; quality?: number } = {},
): Promise<string> {
  const canvas = new OffscreenCanvas(width, height);
  canvas.getContext("2d")!.putImageData(new ImageData(rgba, width, height), 0, 0);
  return URL.createObjectURL(await canvas.convertToBlob({ type, ...(quality !== undefined && { quality }) }));
}
