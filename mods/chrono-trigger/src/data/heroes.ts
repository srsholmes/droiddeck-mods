/**
 * The seven, by the game's own number. The tech points each tech costs, in the order they are learned: read from the
 * game's exe (0x3982D0) and the same as in published tables. 0: comes with the hero or the story.
 */
export interface Hero {
  name: string;
  /** Own colour, behind the painted figure. */
  colour: string;
  /** Where the face is in the painted figure, from its left edge (0) to its right (1). */
  face: number;
  techPoints: readonly number[];
}
export const HEROES: readonly Hero[] = [
  { name: "Crono", colour: "#2f8f93", face: 0.45, techPoints: [5, 90, 0, 200, 500, 400, 800, 1000] },
  { name: "Marle", colour: "#b9c7a2", face: 0.47, techPoints: [10, 50, 0, 150, 250, 400, 600, 900] },
  { name: "Lucca", colour: "#cf7a3a", face: 0.58, techPoints: [10, 60, 0, 160, 250, 400, 600, 1000] },
  { name: "Robo", colour: "#c2a35a", face: 0.42, techPoints: [0, 0, 5, 150, 400, 600, 800, 1000] },
  { name: "Frog", colour: "#7f9d45", face: 0.45, techPoints: [10, 15, 0, 160, 250, 400, 600, 1000] },
  { name: "Ayla", colour: "#d08d74", face: 0.4, techPoints: [10, 60, 100, 200, 400, 600, 800, 1000] },
  { name: "Magus", colour: "#7d78a8", face: 0.3, techPoints: [0, 0, 0, 400, 400, 400, 900, 900] },
];
/** Whose third tech is taught by Spekkio and costs no points. */
export const TAUGHT = new Set([0, 1, 2, 4]);
export const AYLA = 5;
