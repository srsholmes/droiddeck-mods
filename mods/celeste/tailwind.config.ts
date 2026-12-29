import type { Config } from "tailwindcss";

/** The game's paper, its ink, and the two berries. */
export default {
  content: [],
  theme: {
    extend: {
      colors: {
        "paper-ink": "rgb(var(--paper-ink) / <alpha-value>)",
        "paper-muted": "rgb(var(--paper-muted) / <alpha-value>)",
        berry: "rgb(var(--berry) / <alpha-value>)",
        gold: "rgb(var(--gold) / <alpha-value>)",
      },
    },
  },
} satisfies Config;
