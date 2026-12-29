import { createContext, useCallback, useContext, useState, type CSSProperties, type ReactNode } from "react";
import { useGameFile, useTopic } from "../companion.ts";

const Pictures = createContext<(name: string | undefined) => string | undefined>(() => undefined);

/** Hands out the addresses of pictures the mod copied from the player's own game. Undefined until one is there. */
export function ArtProvider({ children }: { children: ReactNode }) {
  const art = useTopic("art");
  const base = useGameFile("BepInEx/plugins/DroidDeckDredge/art/");
  const find = useCallback((name: string | undefined) => (name && art?.pics[name] ? `${base}${art.pics[name]}?v=${art.stamp}` : undefined), [art, base]);
  return <Pictures value={find}>{children}</Pictures>;
}

export const usePicture = (name: string | undefined) => useContext(Pictures)(name);

interface Props {
  name: string | undefined;
  className?: string;
  style?: CSSProperties;
  /** Drawn until the picture is there, and when there is none. */
  children?: ReactNode;
  /** It carries meaning, so nothing may lie over it. */
  icon?: boolean;
}

/** One of the game's pictures, whole, in the box its classes give it. */
export function Picture({ name, className = "", style, children, icon }: Props) {
  const url = usePicture(name);
  const [failed, setFailed] = useState<string>();
  if (!url || failed === url) return <>{children}</>;
  return (
    <img
      src={url}
      alt=""
      draggable={false}
      data-icon={icon ? "" : undefined}
      className={`object-contain ${className}`}
      style={style}
      onError={() => setFailed(url)}
      onLoad={(e) => e.currentTarget.naturalWidth <= 1 && setFailed(url)}
    />
  );
}
