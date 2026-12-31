/**
 * The portrait of each skill: its name in the game's files, and how far down its face is, in percent, for a crop.
 * Looked up in the build of 22 October 2026.
 */
export const portraits: Record<string, { texture: string; at: number }> = {
  LOGIC: { texture: "portrait_logic", at: 42 },
  ENCYCLOPEDIA: { texture: "portrait_encyclopedia", at: 48 },
  RHETORIC: { texture: "portrait_rhetoric", at: 12 },
  DRAMA: { texture: "portrait_drama_rank1", at: 14 },
  CONCEPTUALIZATION: { texture: "portrait_conceptualization_rank1", at: 34 },
  VISUAL_CALCULUS: { texture: "portrait_visual-calculus_rank1", at: 30 },
  VOLITION: { texture: "portrait_volition", at: 45 },
  INLAND_EMPIRE: { texture: "portrait_inland-empire", at: 22 },
  EMPATHY: { texture: "portrait_empathy", at: 35 },
  AUTHORITY: { texture: "portrait_authority", at: 45 },
  ESPRIT_DE_CORPS: { texture: "portrait_esprit-de-Corps", at: 40 },
  SUGGESTION: { texture: "portrait_suggestion", at: 85 },
  ENDURANCE: { texture: "portrait_endurance", at: 25 },
  PAIN_THRESHOLD: { texture: "portrait_pain-threshold", at: 25 },
  PHYSICAL_INSTRUMENT: { texture: "portrait_physical-instrument", at: 60 },
  ELECTROCHEMISTRY: { texture: "portrait_electrochemistry", at: 8 },
  SHIVERS: { texture: "portrait_shivers", at: 25 },
  HALF_LIGHT: { texture: "portrait_half-light", at: 38 },
  HE_COORDINATION: { texture: "portrait_he_coordination", at: 55 },
  PERCEPTION: { texture: "portrait_perception", at: 45 },
  REACTION: { texture: "portrait_reaction", at: 22 },
  SAVOIR_FAIRE: { texture: "portrait_savoir-faire", at: 45 },
  INTERFACING: { texture: "portrait_interfacing", at: 65 },
  COMPOSURE: { texture: "portrait_composure", at: 45 },
};
