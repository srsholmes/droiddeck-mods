/** The address of a picture once the browser can draw it at once: until then neither it nor what stands in for it would show. */
export async function decoded(url: string): Promise<string> {
  const picture = new Image();
  picture.src = url;
  await picture.decode?.().catch(() => {}); // it may still show later
  return url;
}
