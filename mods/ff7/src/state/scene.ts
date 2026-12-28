import { useMemo } from "react";
import { useTopic } from "../companion.ts";
import { fromMiddleOf, readCamera, type Project } from "../logic/camera.ts";
import { paint, type Painting } from "../logic/painting.ts";
import { joinScene } from "../logic/scene.ts";
import { readFloor, readPlan, type FieldPlan } from "../logic/script.ts";

export interface LoadedScene {
  id: number;
  rev: number;
  /** A painting, or the reason there is none. */
  painting: Painting | string;
  /** Missing when the field has several cameras. */
  project?: Project;
  plan: FieldPlan;
  floor: ReturnType<typeof readFloor>;
}

const attempt = <T>(what: () => T, otherwise: T): T => {
  try {
    return what();
  } catch {
    return otherwise;
  }
};

/** The scene the game sent last, unpacked once. */
export function useScene(): LoadedScene | undefined {
  const a = useTopic("sceneA");
  const b = useTopic("sceneB");
  return useMemo(() => {
    const scene = attempt(() => joinScene(a, b), undefined);
    if (!scene) return undefined;
    let project = attempt(() => readCamera(scene.sections.get(1)), undefined);
    let painting: Painting | string;
    try {
      const picture = paint(scene);
      painting = picture;
      project &&= fromMiddleOf(picture, project);
    } catch (e) {
      painting = e instanceof Error ? e.message : "the painting could not be read";
    }
    return {
      id: scene.id,
      rev: scene.rev,
      painting,
      project,
      plan: attempt(() => readPlan(scene), { things: [], doors: [], saves: [] }),
      floor: attempt(() => readFloor(scene.sections.get(4)), []),
    };
  }, [a, b]);
}
