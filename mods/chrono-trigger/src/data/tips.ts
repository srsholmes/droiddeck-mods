/**
 * Written by us, from knowing the fights: shown under "Tip" and never mixed with what the game's tables say.
 * By the number in the game's monster table. Which part is which, and which to hit first, was compared with ctrando and
 * BelthasarProject (both MIT), as facts.
 */
const zombor = "The halves are opposites. Avoid techs that hit both.";
const shell = "Hit the head. The shell strikes back.";
const arms = "Take out both arms first. They come back after a while.";
const sun = "Hit one flame at a time. Only one of them hurts it, and it shuffles them.";
const melphyx = "Water softens it. After that, physical techs.";
const azala = "Beat Azala first. Until then the Tyranno’s guard is up.";
const hands = "Hit the face. The hands strike back.";
const tank = "Take out the head first. It heals the tank.";
const pods = "Take out the pods first. They come back after a count.";
const brain = "Leave one display standing. With all of them gone she hits much harder.";
const chains = "He can’t be hurt behind his barrier. Hit the chains.";
export const TIPS: Readonly<Record<number, string>> = {
  10: "Stop hitting it while it takes a guard stance. It stores what you do and gives it back.",
  58: melphyx,
  110: shell,
  111: shell,
  147: tank,
  148: tank,
  149: "It answers with the kind of attack it was last hit with. Physical is the safest.",
  153: "When it gathers a storm, Slurp Slash breaks it.",
  154: azala,
  155: "Lightning breaks its guard. Later it lets the lightning out again.",
  167: chains,
  169: "When it dares you to attack, wait. It hits back hard.",
  173: tank,
  176: hands,
  177: hands,
  178: hands,
  179: zombor,
  180: zombor,
  181: melphyx,
  182: melphyx,
  183: brain,
  188: azala,
  189: "It counts down to a big fire attack. Armour against fire helps.",
  190: brain,
  207: pods,
  209: arms,
  210: arms,
  211: arms,
  212: pods,
  215: shell,
  216: shell,
  241: chains,
  246: sun,
  247: sun,
  249: "His barrier changes. This screen shows what works now. The Masamune weakens his magic guard.",
};
/** Other big ones, so they are shown first. */
const MORE = [143, 144, 151, 152, 156, 157, 158, 159, 161, 162, 165, 168, 199, 250];
export const BIG = new Set([...Object.keys(TIPS).map(Number), ...MORE]);
/**
 * Parts to leave for last, whatever their health, as the tips say: Melphyx's core, the shells, the tank behind its head, Ozzie
 * behind his barrier, the hands, the displays, the Tyranno, Giga Gaia's head, the Guardian and the Son of the Sun.
 */
export const LAST = new Set([58, 111, 147, 148, 167, 177, 178, 183, 188, 209, 212, 215, 246]);
/** Parts that strike back, that have to stay, or that are opposites: while one stands, nothing that hits several. */
export const ONE_AT_A_TIME = new Set([111, 177, 178, 179, 180, 183, 215, 247]);
/** Parts of one enemy that share a name or have none. */
export const PARTS: Readonly<Record<number, string>> = {
  53: "upper half",
  54: "lower half",
  55: "upper half",
  56: "lower half",
  58: "core",
  110: "head",
  111: "shell",
  179: "lower half",
  180: "upper half",
  181: "lower half",
  182: "upper half",
  184: "upper half",
  185: "lower half",
  215: "shell",
  216: "head",
  241: "chains",
};
