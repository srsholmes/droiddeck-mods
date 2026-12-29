import { Picture } from "@mods/gta-de/react";

/** One of the game's loading paintings behind a screen; without it, a skyline of our own. */
export function Painting({ name, at }: { name: string; at: string }) {
  return (
    <div data-clip className="absolute inset-0 overflow-hidden bg-[#ebedc8]">
      <Picture name={name} fit="cover" at={at} className="absolute inset-0 h-full w-full" instead={<Skyline />} />
    </div>
  );
}

function Skyline() {
  return (
    <svg viewBox="0 0 470 405" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 h-full w-full" aria-hidden>
      <rect width="470" height="405" fill="#ebedc8" />
      <circle cx="352" cy="150" r="58" fill="#f6e3b5" />
      <path d="M0 250h30v-30h36v18h28v-60h34v44h30v-22h44v50h26v-92h12v-22h26v114h32v-46h40v30h26v-70h44v52h30v-24h32v223H0z" fill="#d2deb2" />
      <path d="M0 300h48v-34h40v20h52v-48h38v62h44v-26h56v40h40v-66h46v44h50v-30h56v143H0z" fill="#b9cf9a" />
      <path d="M0 405v-62c90-18 180-8 260-4s150-14 210-8v74z" fill="#e6cf98" stroke="#1b1812" strokeWidth="4" />
      <g fill="none" stroke="#1b1812" strokeLinecap="round">
        <path d="M408 400c-8-70-6-130 8-196" strokeWidth="13" />
        <path
          d="M416 204c-22-24-50-26-72-8M416 204c-18-4-46 10-54 36M416 204c-4-26 6-48 26-58M416 204c22-20 40-18 54-4M416 204c20 2 36 18 42 42M416 204c-16-22-34-40-56-40"
          strokeWidth="11"
        />
      </g>
    </svg>
  );
}

/** A weapon as the game draws it, or its name. */
export function Gun({ art, name, className, bare }: { art: string; name: string; className: string; bare?: boolean }) {
  return (
    <Picture
      name={`T_${art}_BC`}
      className={className}
      instead={
        bare ? null : (
          <span className={`flex items-center justify-center break-words text-center text-[14px] font-bold leading-none tracking-tight ${className}`}>
            {name}
          </span>
        )
      }
    />
  );
}
