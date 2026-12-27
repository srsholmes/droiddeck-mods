import { useArt } from "../art.tsx";

/** The biome's loading screen behind everything, dimmed so text stays readable. The picture fills only part of its file: 636 x 180 of 1024 x 256. */
export function Backdrop({ id, shade }: { id: string | undefined; shade: string }) {
  const url = useArt().backdrop(id);
  return (
    <div className="absolute inset-0 -z-10 bg-gradient-to-b from-[#1b1740] to-[#0a0814]" aria-hidden>
      {url && (
        <div
          className="pixel absolute inset-0 bg-no-repeat brightness-75"
          style={{ backgroundImage: `url("${url}")`, backgroundSize: "auto 142.2%", backgroundPosition: "25% 0" }}
        />
      )}
      {url && <div className="absolute inset-0" style={{ background: shade }} />}
    </div>
  );
}
