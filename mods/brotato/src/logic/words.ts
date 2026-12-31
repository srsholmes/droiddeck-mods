/** The game marks words up as "[color=#00ff00]+3[/color] Crust ([img=20x20]res://items/stats/armor.png[/img])". */
export type Tone = "good" | "bad" | "quiet" | "label" | undefined;
export type Piece = { text: string; tone: Tone } | { picture: string };

/** The game's default colours by what they mean. A player can choose others: those stay unmarked and still read well. */
const TONES: Record<string, Tone> = { "00ff00": "good", ff0000: "bad", "555555": "quiet", eae2b0: "label" };

/** One list of pieces for each line. Marks that mean nothing here are left out, brackets that are no marks stay. */
export function lines(marked: string): Piece[][] {
  const out: Piece[][] = [[]];
  const tones: Tone[] = [];
  const add = (piece: Piece) => out.at(-1)!.push(piece);
  const say = (text: string) => {
    text.split("\n").forEach((part, i) => {
      if (i > 0) out.push([]);
      if (part) add({ text: part, tone: tones.at(-1) });
    });
  };
  let at = 0;
  for (const mark of marked.matchAll(/\[img[^\]]*\](.*?)\[\/img\]|\[(\/?)([a-z_]+)(?:[= ]([^\]]*))?\]/g)) {
    say(marked.slice(at, mark.index));
    at = mark.index + mark[0].length;
    const [, picture, closes, name, value] = mark;
    if (picture !== undefined) add({ picture: picture.replace("res://", "") });
    else if (name === "color" && closes) tones.pop();
    else if (name === "color") tones.push(TONES[(value ?? "").replace("#", "").toLowerCase().slice(0, 6)]);
  }
  say(marked.slice(at));
  return out.filter((line) => line.some((p) => "picture" in p || p.text.trim()));
}
