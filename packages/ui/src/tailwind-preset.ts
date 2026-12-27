import type { Config } from "tailwindcss";

/** Shared design tokens. A mod overrides the colours and fonts with CSS variables in its main.css, so shared parts take the game's look. */
export default {
  content: [],
  theme: {
    extend: {
      colors: {
        ground: "rgb(var(--ground) / <alpha-value>)",
        panel: "rgb(var(--panel) / <alpha-value>)",
        ink: "rgb(var(--ink) / <alpha-value>)",
        muted: "rgb(var(--muted) / <alpha-value>)",
        accent: "rgb(var(--accent) / <alpha-value>)",
        danger: "rgb(var(--danger) / <alpha-value>)",
      },
      fontFamily: { display: "var(--font-display)", body: "var(--font-body)" },
      minHeight: { touch: "44px" },
      minWidth: { touch: "44px" },
    },
  },
} satisfies Config;
