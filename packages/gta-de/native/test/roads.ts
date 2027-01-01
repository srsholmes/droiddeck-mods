// One file of a made-up cooked road network, laid out as the game's: NODES0.uasset holds the names, NODES0.uexp tagged values.
interface Place {
  x: number;
  y: number;
  z: number;
  water: boolean;
  off: boolean;
}
/** A place: file and number there. */
type Ref = [file: number, number: number];
export interface Link {
  from: Ref;
  /** The place the link names; lanes[0] lead there, lanes[1] away from it. */
  to: Ref;
  lanes: [number, number];
  /** The file that has it, which may be neither end's. */
  file: number;
}

const i32 = (...n: number[]) => Buffer.from(Int32Array.from(n).buffer);

/** Numbers of places: the cars' first, then the people's (how many, or the places themselves), then the radar's. links: those of all files. */
export function cookedRoads(file: number, { cars, people: walked = 0, radar }: { cars: Place[]; people?: number | Place[]; radar?: Place[] }, links: Link[]) {
  const names: string[] = [];
  const name = (s: string) => i32(names.includes(s) ? names.indexOf(s) : names.push(s) - 1, 0);
  const none = Buffer.alloc(1);
  const tag = (key: string, kind: string, value: Buffer, extra = Buffer.alloc(0)) =>
    Buffer.concat([name(key), name(kind), i32(value.length, 0), extra, none, value]);
  const int = (key: string, n: number) => tag(key, "IntProperty", i32(n));
  const short = (key: string, n: number) => tag(key, "Int16Property", Buffer.from(Int16Array.of(n).buffer));
  const byte = (key: string, n: number) => tag(key, "ByteProperty", Buffer.of(n), name("None"));
  const bool = (key: string, on: boolean) => Buffer.concat([name(key), name("BoolProperty"), i32(0, 0), Buffer.of(+on, 0)]);
  const vector = (key: string, ...v: number[]) =>
    tag(key, "StructProperty", Buffer.from(Float32Array.from(v).buffer), Buffer.concat([name("Vector"), Buffer.alloc(16)]));
  const list = (key: string, kind: string, entries: Buffer[]) => {
    const all = Buffer.concat(entries.map((e) => Buffer.concat([e, name("None")])));
    const inner = Buffer.concat([name(key), name("StructProperty"), i32(all.length, 0), name(kind), Buffer.alloc(17)]);
    return tag(key, "ArrayProperty", Buffer.concat([i32(entries.length), inner, all]), name("StructProperty"));
  };

  const next: Buffer[] = [];
  const node = (p: Place, me: number) => {
    const from = next.length;
    const here = (r: Ref) => r[0] === file && r[1] === me;
    for (const l of links) {
      const to = here(l.from) ? l.to : here(l.to) ? l.from : undefined;
      const index = links.filter((o) => o.file === l.file).indexOf(l);
      if (to) next.push(Buffer.concat([int("AdjNodeIndex", to[1]), int("AdjNodeRegion", to[0]), short("LinkIndex", index), short("LinkRegion", l.file)]));
    }
    return Buffer.concat([
      vector("Position", p.x * 100, -p.y * 100, p.z * 100),
      int("IndexAdjacentNodes", from),
      int("NodeIndex", me),
      byte("NumAdjacentNodes", next.length - from),
      bool("bSwitchedOff", p.off),
      bool("bWaterNode", p.water),
    ]);
  };
  const lists = [list("CarNodes", "PathNode", cars.map(node))];
  const people = typeof walked === "number" ? walked : walked.length;
  if (typeof walked !== "number")
    lists.push(
      list(
        "PedNodes",
        "PathNode",
        walked.map((p, i) => node(p, cars.length + i)),
      ),
    );
  if (radar)
    lists.push(
      list(
        "RadarNodes",
        "PathNode",
        radar.map((p, i) => node(p, cars.length + people + i)),
      ),
    );
  const own = links.filter((l) => l.file === file);
  const ways = own.map((l) =>
    Buffer.concat([int("Node1Region", l.to[0]), int("Node1Index", l.to[1]), byte("LanesTo", l.lanes[0]), byte("LanesFrom", l.lanes[1])]),
  );
  lists.push(list("Links", "PathLink", ways), list("Adjacents", "PathAdjacent", next));
  const uexp = Buffer.concat([...lists, name("None"), i32(0)]);

  const texts = Buffer.concat(names.map((s) => Buffer.concat([i32(s.length + 1), Buffer.from(`${s}\0`), i32(0)])));
  const start = 200;
  const exports = start + texts.length;
  const head = Buffer.alloc(start);
  head.writeUInt32LE(0x9e2a83c1);
  // from 24: size of this file, an empty folder name, flags; then number and place of names, texts, exports, imports, and the end
  i32(exports + 104, 0, 0, names.length, start, 0, 0, 1, exports, 0, exports, exports + 104).copy(head, 24);
  return { uasset: Buffer.concat([head, texts, Buffer.alloc(104)]), uexp };
}
