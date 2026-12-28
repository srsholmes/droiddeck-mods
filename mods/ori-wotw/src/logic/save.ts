interface Saved {
  save?: number | undefined;
}

/** A topic only while it is about the save `place` is in: after the title screen, what the page still has is another's. */
export const ofThisSave = <T extends Saved>(topic: T | undefined, place: Saved | undefined) => (topic?.save === place?.save ? topic : undefined);
