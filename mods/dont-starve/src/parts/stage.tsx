import type { ReactNode } from "react";
import { usePicture } from "../art/library.ts";
import type { Time } from "../protocol.ts";

export type Mood = "day" | "dusk" | "night" | "winter" | "caves" | "camp";

interface Scene {
  painting: string;
  /** Looks past the people in the painting, at the woods, where text can sit. */
  at: [zoom: number, x: number, y: number];
  /** Coloured light laid over the painting: near the light, and far from it. */
  light: [string, string];
  /** What stands in without the painting. */
  stand: [string, string];
}

/** The game's own paintings, one for each kind of light. */
const SCENES: Record<Mood, Scene> = {
  day: { painting: "wolfgang", at: [2.1, 0, 45], light: ["rgb(255 214 120)", "rgb(120 84 30)"], stand: ["#8a7440", "#2a2110"] },
  dusk: { painting: "maxwell", at: [2.1, 0, 40], light: ["rgb(255 140 80)", "rgb(92 30 74)"], stand: ["#8a4432", "#2a1022"] },
  night: { painting: "night", at: [1.05, 40, 40], light: ["rgb(225 210 255)", "rgb(120 95 200)"], stand: ["#2b2550", "#0a0815"] },
  winter: { painting: "wickerbottom", at: [1.7, 0, 60], light: ["rgb(190 240 245)", "rgb(30 90 110)"], stand: ["#3f7f80", "#0f2226"] },
  caves: { painting: "wendy", at: [2, 0, 40], light: ["rgb(120 180 170)", "rgb(12 16 40)"], stand: ["#1f3d3c", "#070d0f"] },
  camp: { painting: "maxwell", at: [1.18, 95, 30], light: ["rgb(255 200 120)", "rgb(70 40 24)"], stand: ["#6a5230", "#1c140b"] },
};

export function moodOf(time: Time | undefined): Mood {
  if (time?.place === "caves" || time?.place === "ruins") return "caves";
  if (time?.phase === "night") return "night";
  if (time?.phase === "dusk") return "dusk";
  return time?.season === "winter" ? "winter" : "day";
}

/** The painting behind everything, darker at the edges and under text. `danger` lets red in from the sides. */
export function Stage({ mood, danger, children }: { mood: Mood; danger?: boolean; children: ReactNode }) {
  const { painting, at, light, stand } = SCENES[mood];
  const url = usePicture(`bg_loading_loading_${painting}`, `loading_${painting}`);
  return (
    <div className="relative isolate h-full overflow-hidden">
      <div className="absolute inset-0 -z-10 overflow-hidden" data-clip>
        <div className="absolute inset-0" style={{ background: `radial-gradient(70% 60% at 50% 25%, ${stand[0]}, ${stand[1]} 85%)` }} />
        {url && (
          <img
            src={url}
            alt=""
            className="absolute inset-0 h-full w-full object-cover"
            style={{ objectPosition: `${at[1]}% ${at[2]}%`, transform: `scale(${at[0]})`, transformOrigin: `${at[1]}% ${at[2]}%` }}
          />
        )}
        <div
          className="absolute inset-0 mix-blend-overlay"
          style={{ background: `radial-gradient(90% 85% at 62% 22%, ${light[0]}, ${light[1]} 90%)`, opacity: 0.8 }}
        />
        <div className="absolute inset-0 bg-[radial-gradient(85%_75%_at_50%_45%,transparent_40%,rgb(0_0_0/0.6))]" />
        {danger && <div className="absolute inset-0 bg-[radial-gradient(80%_80%_at_50%_45%,transparent_45%,rgb(150_16_0/0.6))]" />}
      </div>
      {children}
    </div>
  );
}
