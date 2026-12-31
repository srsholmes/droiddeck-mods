/** The game's names for the pictures its own screens are made of. */
export const PIECES = {
  tab: "PCButtonUp3",
  tabOpen: "PCButtonOver3",
  frame: "Pause_Box_Frame",
  paper: "Asset_Paper",
  ring: "Asset_SmallRingHighlight",
  wheels: "HUD_HealthEve_Cover",
  glass: "HUD_Health_CoverBar",
  tube: "HUD_HealthEve_Underlay",
  health: "HUD_HealthBar",
  eve: "HUD_EveBar",
  dollars: "Adam_Counter",
  adam: "Adam_Adam_Counter_Dim",
} as const;
export type Piece = keyof typeof PIECES;
