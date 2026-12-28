import { useEffect, useState } from "react";
import { FOLDER, type Found } from "../logic/setup.ts";

const FIRST_LOOK_MS = 4000;
const LOOK_AGAIN_MS = 5000;
/** Reading the game's 5 MB library is only worth it once waiting is no longer normal. */
const LOOK_INSIDE_MS = 60_000;

async function read(path: string): Promise<ArrayBuffer | null> {
  try {
    return await window.droiddeck.readGameFile(path);
  } catch {
    return null;
  }
}

const text = (b: ArrayBuffer | null) => b && new TextDecoder().decode(b);

/** While nothing is connected, looks in the game's folder for the reason. */
export function useFound(looking: boolean): Found | null {
  const [found, setFound] = useState<Found | null>(null);
  useEffect(() => {
    if (!looking || !window.droiddeck.info.gameFiles) return;
    const since = Date.now();
    let patched: boolean | undefined;
    let timer: ReturnType<typeof setTimeout>;
    let stopped = false;
    const look = async () => {
      const [ini, log] = [text(await read("Memoria.ini")), text(await read(`${FOLDER}/companion/companion.log`))];
      if (patched === undefined && Date.now() - since > LOOK_INSIDE_MS) {
        const library = await read("x64/FF9_Data/Managed/Assembly-CSharp.dll");
        // The original library never mentions Memoria.
        if (library) patched = new TextDecoder("latin1").decode(library).includes("Memoria");
      }
      if (stopped) return;
      setFound({ ini, log, patched });
      timer = setTimeout(look, LOOK_AGAIN_MS);
    };
    timer = setTimeout(look, FIRST_LOOK_MS);
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [looking]);
  return found;
}
