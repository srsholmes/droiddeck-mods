import type { Config } from "tailwindcss";

export default {
  content: [],
  theme: {
    extend: { colors: { sage: "rgb(var(--sage) / <alpha-value>)", water: "rgb(var(--water) / <alpha-value>)" }, fontFamily: { number: "var(--font-number)" } },
  },
} satisfies Config;
