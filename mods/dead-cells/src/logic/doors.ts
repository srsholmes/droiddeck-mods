export interface Door {
  name: string;
  /** Run time in seconds at which it closes. */
  at: number;
  when: "here" | "next" | "later";
}

/** Doors that close at the same moment. */
export interface DoorGroup {
  names: string[];
  at: number;
  /** Seconds left; 0 when closed. */
  left: number;
  near: boolean;
}

export interface DoorPlan {
  /** The door to run for: the first one still open. */
  target?: DoorGroup;
  /** Other open doors, soonest first. */
  others: DoorGroup[];
  /** Doors of this biome or passage that have closed. */
  missed: DoorGroup[];
}

/** A door is open while the clock is below `at`, one second past the time on its sign (ChallengeZDoor.checkChallengeCondition). */
export function planDoors(doors: readonly Door[], time: number): DoorPlan {
  const groups = new Map<string, DoorGroup>();
  for (const door of doors) {
    const near = door.when !== "later";
    const key = `${door.at}-${near}`;
    const group = groups.get(key) ?? { names: [], at: door.at, left: Math.max(0, door.at - time), near };
    // A passage that forks is named "Stilt Village, Graveyard", so different doors can share a biome.
    for (const name of door.name.split(", ")) if (!group.names.includes(name)) group.names.push(name);
    groups.set(key, group);
  }
  const sorted = [...groups.values()].sort((a, b) => Number(b.near) - Number(a.near) || a.at - b.at);
  const [target, ...others] = sorted.filter((g) => g.left > 0);
  return { target, others, missed: sorted.filter((g) => g.near && g.left === 0) };
}
