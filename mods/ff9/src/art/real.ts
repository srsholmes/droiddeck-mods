/** Calls back when the picture loads and is more than the single dot the package ships. Returns the way to stop. */
export function whenReal(address: string, then: () => void, image: Pick<HTMLImageElement, "onload" | "naturalWidth" | "src"> = new Image()): () => void {
  image.onload = () => {
    if (image.naturalWidth > 1) then();
  };
  image.src = address;
  return () => {
    image.onload = null;
  };
}
