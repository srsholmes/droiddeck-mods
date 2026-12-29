/**
 * Our own advice, not the game's: one or two lines per mechanic, shown as "Our tip".
 * The names are the game's own for the things placed in a room. Most telling first: the first match is the tip.
 */
export interface Tip {
  things: readonly string[];
  title: string;
  text: string;
}

export const WIND: Tip = {
  things: [],
  title: "Wind",
  text: "Push with it, not against it. Jump early when it is behind you, and hold on to a wall until a strong gust is over.",
};

export const TIPS: readonly Tip[] = [
  {
    things: ["finalBoss"],
    title: "Her shots",
    text: "Keep moving and reach the next hit quickly. A new dash comes with every hit, so spend the old one just before.",
  },
  {
    things: ["seeker"],
    title: "Seekers",
    text: "It charges where you were. Wait for the charge, step aside, and go while it is stunned at the wall. You can also bounce off its head.",
  },
  { things: ["risingLava", "sandwichLava"], title: "Rising heat", text: "Steady beats fast. Look one platform ahead of you, never down." },
  {
    things: ["flingBird", "flingBirdIntro"],
    title: "The bird's throw",
    text: "Hold the direction before it lets go, and keep your dash until the throw slows down.",
  },
  {
    things: ["glider"],
    title: "Jellyfish",
    text: "Down falls faster, up floats longer. Throw it up, dash, and catch it again: that is a second dash for free.",
  },
  { things: ["eyebomb"], title: "Puffers", text: "Coming from the side it throws you far, from above it throws you up. Your dash comes back every time." },
  {
    things: ["lightning", "lightningBlock"],
    title: "Lightning",
    text: "The way is decided before you jump. Count the beats on the ledge first; there is no time to look on the way.",
  },
  { things: ["badelineBoost"], title: "The lift up", text: "Your dash is full after each throw. Use the slow moment at the top to pick the next side." },
  {
    things: ["infiniteStar"],
    title: "Feathers",
    text: "Fly wide, soft curves. Small stick movements steer better than hard ones, and a wall only bounces you.",
  },
  {
    things: ["theoCrystal"],
    title: "Carrying",
    text: "Throw first, follow after. Thrown upwards it gives you time for a dash, and you can jump again as you catch it.",
  },
  {
    things: ["fireBall", "coreModeToggle", "iceBlock"],
    title: "Hot and cold",
    text: "Decide the mode before you jump. Cold makes the balls safe to stand on, hot makes the walls carry you.",
  },
  { things: ["bounceBlock"], title: "Core blocks", text: "Jump a moment after it pushes, not with it. Late in the push gives the most height." },
  { things: ["booster"], title: "Bubbles", text: "You leave in the direction you hold. You need not wait: dash at once, or jump out to save your dash." },
  {
    things: ["dreamBlock"],
    title: "Dream blocks",
    text: "You come out with a full dash and can jump at the very edge. The angle going in is the angle coming out.",
  },
  { things: ["swapBlock"], title: "Swap blocks", text: "Every dash moves it, wherever you are. Jump near the end of its way to take its speed with you." },
  {
    things: ["moveBlock"],
    title: "Arrow blocks",
    text: "Hold on and steer with up and down. Let go before it breaks: it is back at the start in a few seconds.",
  },
  { things: ["crushBlock"], title: "Angry blocks", text: "It comes back towards your dash. Hit it, then be gone from that side, or ride along on its top." },
  { things: ["zipMover"], title: "Zip movers", text: "It carries its speed over to you. Jump just before it stops and you fly much further." },
  { things: ["cassetteBlock"], title: "Cassette blocks", text: "Listen, don't look. The blocks change on the beat, and the last ticks announce it." },
  { things: ["rotateSpinner", "trackSpinner"], title: "Moving blades", text: "Watch one full round first. Then follow behind a blade instead of meeting it." },
  { things: ["cloud"], title: "Clouds", text: "Jump as the cloud comes up again, not when you land. Pink ones carry you only once." },
  { things: ["touchSwitch"], title: "Touch switches", text: "They stay lit until you die, so any order is fine. Take the hardest one first." },
  {
    things: ["triggerSpikesUp", "triggerSpikesDown", "triggerSpikesLeft", "triggerSpikesRight"],
    title: "Dust under foot",
    text: "The first touch is free. Touch and leave at once; a second later it bites.",
  },
  {
    things: ["refill"],
    title: "Green crystals",
    text: "You take it only with your dash spent. Dash through it, not towards it, and hold the next direction early.",
  },
  { things: ["wallBooster"], title: "Moving walls", text: "Hold on and let it carry you, then jump at the end: the push stays with you." },
  {
    things: ["crumbleBlock", "fallingBlock"],
    title: "Falling ground",
    text: "It waits a moment before it goes. Use the moment to line up the jump, not to hurry.",
  },
  {
    things: ["wallSpringLeft", "wallSpringRight", "spring"],
    title: "Springs",
    text: "A spring gives your dash and your grip back. Use both before you touch it.",
  },
  { things: ["spinner"], title: "Crystals", text: "They are a little smaller than they look, and so are you. The straight way is often the safe one." },
];

export const ANYWHERE: Tip = {
  things: [],
  title: "This room",
  text: "Play it up to the point where it goes wrong and stop there on purpose. Two or three calm looks at the next jump beat ten hurried tries.",
};
