/** What the game's icon numbers stand for. The numbers follow the order of the pictures' names; seven of them were
 * checked against the places the game's script gives them. The picture is T_radar_<file>_BC. */
export interface Icon {
  file: string;
  name: string;
  /** Always on the map: never picked as the target by itself, and not kept at the edge. */
  shop?: true;
}
export const ICONS: Record<number, Icon> = {
  1: { file: "asuka", name: "Asuka" },
  2: { file: "bomb", name: "Bomb shop", shop: true },
  3: { file: "cat", name: "Catalina" },
  6: { file: "don", name: "Donald" },
  7: { file: "eight", name: "8-Ball" },
  8: { file: "el", name: "El Burro" },
  9: { file: "ice", name: "D-Ice" },
  10: { file: "joey", name: "Joey" },
  11: { file: "kenji", name: "Kenji" },
  12: { file: "liz", name: "Contact" },
  13: { file: "luigi", name: "Luigi" },
  15: { file: "ray", name: "Ray" },
  16: { file: "sal", name: "Salvatore" },
  17: { file: "save", name: "Safehouse", shop: true },
  18: { file: "spray", name: "Spray shop", shop: true },
  19: { file: "tony", name: "Toni" },
  20: { file: "weapon", name: "Gun shop", shop: true },
};

/** The game's blip colours 0 to 6. Source: Sanny Builder library, GTA III. */
export const COLOURS = ["#e5533d", "#6fbf73", "#7fb7e8", "#c9d6de", "#f2d24b", "#e8489b", "#5fd3d8"];
