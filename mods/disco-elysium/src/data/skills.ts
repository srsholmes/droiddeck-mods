/**
 * The four attributes and their skills, in the order of the game's character sheet. `key` is the game's own name for it;
 * the game side sends the skills in this order.
 */
export const attributes = [
  { key: "INT", name: "Intellect", colour: "#4fb3c9" },
  { key: "PSY", name: "Psyche", colour: "#9179e0" },
  { key: "FYS", name: "Physique", colour: "#dc4c70" },
  { key: "MOT", name: "Motorics", colour: "#e3b534" },
] as const;

export const skills = [
  { key: "LOGIC", name: "Logic" },
  { key: "ENCYCLOPEDIA", name: "Encyclopedia" },
  { key: "RHETORIC", name: "Rhetoric" },
  { key: "DRAMA", name: "Drama" },
  { key: "CONCEPTUALIZATION", name: "Conceptualization" },
  { key: "VISUAL_CALCULUS", name: "Visual Calculus" },
  { key: "VOLITION", name: "Volition" },
  { key: "INLAND_EMPIRE", name: "Inland Empire" },
  { key: "EMPATHY", name: "Empathy" },
  { key: "AUTHORITY", name: "Authority" },
  { key: "ESPRIT_DE_CORPS", name: "Esprit de Corps" },
  { key: "SUGGESTION", name: "Suggestion" },
  { key: "ENDURANCE", name: "Endurance" },
  { key: "PAIN_THRESHOLD", name: "Pain Threshold" },
  { key: "PHYSICAL_INSTRUMENT", name: "Physical Instrument" },
  { key: "ELECTROCHEMISTRY", name: "Electrochemistry" },
  { key: "SHIVERS", name: "Shivers" },
  { key: "HALF_LIGHT", name: "Half Light" },
  { key: "HE_COORDINATION", name: "Hand/Eye Coordination" },
  { key: "PERCEPTION", name: "Perception" },
  { key: "REACTION", name: "Reaction Speed" },
  { key: "SAVOIR_FAIRE", name: "Savoir Faire" },
  { key: "INTERFACING", name: "Interfacing" },
  { key: "COMPOSURE", name: "Composure" },
] as const;

/** Where a long name may break on a narrow portrait. */
const BREAKS: Record<string, string> = {
  Encyclopedia: "Encyclo\u00adpedia",
  Conceptualization: "Concep\u00adtualization",
  "Physical Instrument": "Physical Instru\u00adment",
  Electrochemistry: "Electro\u00adchemistry",
  "Hand/Eye Coordination": "Hand/Eye Coordi\u00adnation",
  Perception: "Percep\u00adtion",
  Suggestion: "Sugges\u00adtion",
  Interfacing: "Inter\u00adfacing",
  Composure: "Compo\u00adsure",
};
export const breakable = (name: string) => BREAKS[name] ?? name;

export const SKILLS_PER_ATTRIBUTE = 6;
export const attributeOf = (skill: number) => attributes[Math.floor(skill / SKILLS_PER_ATTRIBUTE)]!;
